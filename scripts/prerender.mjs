#!/usr/bin/env node
/**
 * Postbuild prerenderer.
 *
 * Reads every sitemap-*.xml in public/, extracts canonical URLs, then for each
 * path writes dist/<path>/index.html with route-specific <title>, meta
 * description, <link rel=canonical>, Open Graph, Twitter card tags and a real <h1>.
 * React then renders over it normally.
 *
 * Format pages pull their copy from src/data/oohFormats.ts — the same
 * hand-written metaTitle/metaDescription/description the app renders — rather
 * than generating boilerplate from the slug. That is the difference between 55
 * near-identical stub pages and 55 pages with distinct, real content.
 *
 * No headless browser. No SSR. Just static SEO HTML so Googlebot stops filing
 * pages under "Crawled - currently not indexed".
 *
 * Fail-soft: errors are logged but never crash the build.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST = 'dist';
const PUBLIC = 'public';
const ORIGIN = 'https://mediabuyinglondon.co.uk';

/**
 * Paths that must never be written as indexable static HTML, even if a stale
 * sitemap lists them. These are legacy aliases, transactional steps or admin
 * screens; they carry <meta robots=noindex> from React at runtime and a
 * prerendered copy would hand Googlebot an indexable page with a
 * self-canonical before that ever runs.
 */
const NEVER_PRERENDER = new Set([
  '/amp',
  '/quote',
  '/quote-plan',
  '/quote-submitted',
  '/brief-plan',
  '/brief-submitted',
  '/configurator',
  '/create-account',
  '/account-created',
  '/client-portal',
  '/thank-you',
  '/auth',
  '/cms',
  '/email-test',
  '/hometest1',
  '/hometest2',
]);

function log(msg) { console.log(`[prerender] ${msg}`); }
function warn(msg) { console.warn(`[prerender] ${msg}`); }

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Load the OOH format catalogue out of TypeScript so the prerenderer and the
 * app can never drift apart. esbuild bundles it to a temp ESM file; the .jpg
 * hero imports are loaded as text since we only need the copy, not the images.
 */
async function loadFormats() {
  const tmp = resolve('scripts/.prerender-formats.mjs');
  try {
    const { build } = await import('esbuild');
    await build({
      entryPoints: ['src/data/oohFormats.ts'],
      bundle: true,
      format: 'esm',
      outfile: tmp,
      logLevel: 'silent',
      alias: { '@': './src' },
      loader: { '.jpg': 'text', '.png': 'text', '.webp': 'text', '.svg': 'text' },
    });
    const mod = await import(pathToFileURL(tmp).href);
    const bySlug = new Map();
    for (const f of mod.oohFormats || []) bySlug.set(f.slug, f);
    return bySlug;
  } catch (e) {
    warn(`could not load oohFormats.ts (${e.message}) — falling back to slug-derived copy`);
    return new Map();
  } finally {
    try { rmSync(tmp, { force: true }); } catch {}
  }
}

// Words that stay lowercase mid-title, and tokens that are always uppercase.
const LOWER_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'with']);
const UPPER_WORDS = new Set(['ooh', 'dooh', 'uk', 'tv', 'led', 'hd', 'vip', 'gp', 'xtp', 'd6', 'd48']);

function titleize(slug) {
  return slug
    .split('-')
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (UPPER_WORDS.has(lower)) return lower.toUpperCase();
      if (i > 0 && LOWER_WORDS.has(lower)) return lower;
      if (/^\d/.test(w)) return w; // "48", "96", "6" stay as-is
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

/**
 * Build a natural page phrase from a slug without repeating words the slug
 * already contains. Naively appending "Advertising London" produced titles like
 * "Airport Advertising Advertising London | Media Buying London" and
 * "Rail Advertising London Advertising London" on 11 of the 16 /ooh pages.
 */
function phrase(slug) {
  const base = titleize(slug);
  const hasAdvertising = /advertis/i.test(base);
  const hasLondon = /london/i.test(base);
  const subject = hasAdvertising ? base : `${base} Advertising`;
  return {
    subject,
    title: hasLondon ? subject : `${subject} London`,
    h1: hasLondon ? subject : `${subject} in London`,
  };
}

try {
  if (!existsSync(DIST)) { warn('dist/ not found, skipping'); process.exit(0); }
  const tpl = readFileSync(join(DIST, 'index.html'), 'utf8');
  const formats = await loadFormats();
  log(`loaded ${formats.size} OOH formats from src/data/oohFormats.ts`);

  // Collect all URLs from sitemaps
  const sitemapFiles = readdirSync(PUBLIC).filter(f => /^sitemap-.*\.xml$/.test(f));
  const urls = new Set();
  for (const f of sitemapFiles) {
    const xml = readFileSync(join(PUBLIC, f), 'utf8');
    for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
      try {
        const u = new URL(m[1]);
        if (u.hostname.replace(/^www\./, '') !== 'mediabuyinglondon.co.uk') continue;
        let path = u.pathname.replace(/\/+$/, '') || '/';
        urls.add(path);
      } catch {}
    }
  }
  log(`found ${urls.size} unique URL paths across ${sitemapFiles.length} sitemaps`);

  /**
   * Extra prose written into <noscript>. Real, page-specific sentences —
   * this is what turns a JS shell into something worth indexing for a crawler
   * that does not execute the bundle.
   */
  function bodyFor(path) {
    if (path.startsWith('/outdoor-media/')) {
      const fmt = formats.get(path.replace('/outdoor-media/', ''));
      if (!fmt) return null;
      const facts = [
        fmt.physicalSize && `<li><strong>Size:</strong> ${escapeHtml(fmt.physicalSize)}</li>`,
        fmt.placement && `<li><strong>Placement:</strong> ${escapeHtml(fmt.placement)}</li>`,
        fmt.audienceProfile && `<li><strong>Audience:</strong> ${escapeHtml(fmt.audienceProfile)}</li>`,
        fmt.priceRange && `<li><strong>Indicative rates:</strong> ${escapeHtml(fmt.priceRange)}</li>`,
        fmt.londonCoverage && `<li><strong>London coverage:</strong> ${escapeHtml(fmt.londonCoverage)}</li>`,
        fmt.networks?.length && `<li><strong>Networks:</strong> ${escapeHtml(fmt.networks.join(', '))}</li>`,
      ].filter(Boolean).join('\n          ');
      return `<p>${escapeHtml(fmt.description)}</p>\n        <ul>\n          ${facts}\n        </ul>`;
    }
    return null;
  }

  // Map a route path to {h1, title, description}
  function metaFor(path) {
    if (path === '/') return null; // homepage uses index.html as-is
    const segs = path.replace(/^\//, '').split('/');
    const last = segs[segs.length - 1];
    const human = titleize(last);
    let h1, title, description;

    if (path.startsWith('/outdoor-media/')) {
      // Prefer the hand-written copy from the format catalogue.
      const fmt = formats.get(last);
      if (fmt) {
        h1 = `${fmt.name} in London`;
        title = fmt.metaTitle || `${fmt.name} London | Out-of-Home Format Guide`;
        description = fmt.metaDescription || fmt.description;
      } else {
        const p = phrase(last);
        h1 = p.h1;
        title = `${p.title} | Out-of-Home Format Guide`;
        description = `${p.subject} in London — specifications, locations, audience reach and rates. Get a same-day quote from Media Buying London.`;
      }
    } else if (path === '/ooh') {
      h1 = 'Out-of-Home Advertising in London';
      title = 'Out-of-Home Advertising London | Media Buying London';
      description = 'Plan and buy every London OOH format — billboards, Tube, bus, taxi, digital screens. Same-day quotes, transparent rates.';
    } else if (path.startsWith('/ooh/')) {
      const p = phrase(last);
      h1 = p.h1;
      title = `${p.title} | Media Buying London`;
      description = `${p.subject} in London — formats, locations, rates and same-day quotes from London's fastest OOH specialists.`;
    } else if (path === '/outdoor-media') {
      h1 = 'Outdoor Media Formats in London';
      title = 'Outdoor Media Formats London | Media Buying London';
      description = 'Browse every outdoor media format available in London — billboards, transit, digital, experiential and more.';
    } else if (path.startsWith('/industries/')) {
      h1 = `OOH Advertising for ${human}`;
      title = `${human} OOH Advertising London | Media Buying London`;
      description = `Out-of-home advertising for ${human} brands in London. Format recommendations, audience targeting and rates.`;
    } else if (path === '/industries') {
      h1 = 'OOH Advertising by Industry';
      title = 'OOH Advertising by Industry | Media Buying London';
      description = 'Out-of-home advertising recommendations tailored to your industry across London.';
    } else if (path.startsWith('/blog/')) {
      h1 = human;
      title = `${human} | Media Buying London Blog`;
      description = `${human} — insights and analysis from London's fastest OOH media buying specialists.`;
    } else if (path === '/blog') {
      h1 = 'Media Buying London Blog';
      title = 'OOH Advertising Insights | Media Buying London Blog';
      description = 'Insights, guides and analysis on out-of-home advertising in London.';
    } else {
      h1 = human;
      title = `${human} | Media Buying London`;
      description = `${human} — London's fastest out-of-home media buying specialists. Transparent rates, same-day quotes.`;
    }
    return { h1, title, description };
  }

  // Replace head tags + body H1
  function render(tpl, path, meta) {
    const canonical = `${ORIGIN}${path}`;
    let html = tpl;

    // Replace <title>
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>`);

    // Replace meta description
    html = html.replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(meta.description)}" />`
    );

    // Replace og:title / og:description / twitter:title / twitter:description
    html = html.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
    html = html.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${escapeHtml(meta.description)}" />`);
    html = html.replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
      `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`);
    html = html.replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`);

    // Inject canonical + og:url just before </head> (the static template intentionally omits canonical)
    const injectHead = `    <link rel="canonical" href="${canonical}" />\n    <meta property="og:url" content="${canonical}" />\n  </head>`;
    html = html.replace('</head>', injectHead);

    // Replace the visible sr-only H1 with a route-specific H1 (still sr-only — visible H1 is rendered by React)
    html = html.replace(
      /<h1 id="seo-h1"[^>]*>[\s\S]*?<\/h1>/,
      `<h1 id="seo-h1" class="sr-only">${escapeHtml(meta.h1)}</h1>`
    );

    // Replace noscript content with route-specific copy
    const body = bodyFor(path) || `<p>${escapeHtml(meta.description)}</p>`;
    html = html.replace(
      /<noscript>[\s\S]*?<\/noscript>/,
      `<noscript>\n      <section id="seo-noscript" style="padding:16px;max-width:900px;margin:0 auto;">\n        <h2>${escapeHtml(meta.h1)}</h2>\n        ${body}\n      </section>\n    </noscript>`
    );

    return html;
  }

  let written = 0, skipped = 0, blocked = 0;
  for (const path of urls) {
    if (NEVER_PRERENDER.has(path)) {
      warn(`refusing to prerender ${path} — noindex route still listed in a sitemap`);
      blocked++;
      continue;
    }
    const meta = metaFor(path);
    if (!meta) { skipped++; continue; }
    try {
      const out = join(DIST, path.replace(/^\//, ''), 'index.html');
      mkdirSync(dirname(out), { recursive: true });
      // Don't overwrite if a real file exists at this path (e.g. sitemap-*.xml)
      if (existsSync(out)) { skipped++; continue; }
      writeFileSync(out, render(tpl, path, meta));
      written++;
    } catch (e) {
      warn(`failed ${path}: ${e.message}`);
    }
  }
  log(`wrote ${written} prerendered pages, skipped ${skipped}, blocked ${blocked}`);
} catch (e) {
  warn(`fatal but not blocking build: ${e.message}`);
  process.exit(0);
}
