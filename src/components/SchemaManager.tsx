import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useGlobalSettings } from '@/hooks/useGlobalSettings';
import { usePageSchema } from '@/hooks/usePageSchema';
import { isNoIndexPath } from '@/lib/seoRoutes';

export const SchemaManager = () => {
  const location = useLocation();
  const { footer } = useGlobalSettings();
  
  // Extract page key from pathname
  const getPageKey = (pathname: string) => {
    if (pathname === '/') return null; // Homepage handled separately
    if (pathname === '/outdoor-media') return 'outdoor_media';
    if (pathname === '/london-ooh-specialists') return 'london_ooh_specialists';
    if (pathname === '/ooh-advertising-london') return 'ooh_advertising_london';
    if (pathname === '/media-buying-rates-london') return 'media_buying_rates_london';
    if (pathname === '/london-ooh-deals') return 'london_ooh_deals';
    if (pathname === '/ooh') return 'ooh_hub';
    if (pathname.startsWith('/ooh/')) {
      const slug = pathname.replace('/ooh/', '').replace(/-/g, '_');
      return `ooh_${slug}`;
    }
    if (pathname.startsWith('/outdoor-media/')) {
      // Handle dynamic format pages
      return null; // These have their own canonical handling
    }
    if (pathname.startsWith('/industries/')) {
      return null; // Industry pages handle their own canonicals
    }
    if (pathname.startsWith('/blog/')) {
      return null; // Blog posts handle their own canonicals
    }
    if (pathname === '/industries') return 'industries';
    if (pathname === '/about') return 'about';
    if (pathname === '/contact') return 'contact';
    if (pathname === '/blog') return 'blog';
    if (pathname === '/faqs') return 'faqs';
    if (pathname === '/brief') return 'brief';
    if (pathname === '/how-we-work') return 'how_we_work';
    if (pathname === '/what-is-media-buying-in-london') return 'what_is_media_buying';
    // /quote and /configurator are legacy aliases of /brief — deliberately no
    // page key, so they inherit the canonical alias instead of their own SEO row.
    if (pathname.startsWith('/privacy-') || pathname.startsWith('/terms-') || 
        pathname.startsWith('/cookie-') || pathname.startsWith('/disclaimer') ||
        pathname.startsWith('/legal/')) {
      return null; // Legal pages handle their own canonicals
    }
    return null;
  };

  const pageKey = getPageKey(location.pathname);
  const { pageData } = usePageSchema(pageKey || '');

  /**
   * Duplicate routes that render identical content under a second URL.
   * Each must canonicalise to the primary URL, otherwise both self-canonicalise
   * and Google splits the ranking signal across two copies of the same page.
   *
   * The legacy /quote* paths are kept as live routes so old links and bookmarks
   * keep working — they just must not compete with /brief* in search.
   */
  const CANONICAL_ALIASES: Record<string, string> = {
    '/quote': '/brief',
    '/quote-plan': '/brief-plan',
    '/quote-submitted': '/brief-submitted',
    '/configurator': '/brief',
    '/formats': '/outdoor-media',
    '/what-is-media-buying': '/what-is-media-buying-in-london',
    '/sitemap-html': '/sitemap',
    '/legal/privacy-policy': '/privacy-policy',
    '/legal/terms-of-service': '/terms-of-service',
    '/legal/cookie-policy': '/cookie-policy',
    '/legal/disclaimer': '/disclaimer',
  };

  const canonicalPathFor = (pathname: string) => {
    // Strip trailing slash so /about/ and /about resolve to one canonical
    const cleanPath =
      pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : pathname;

    if (CANONICAL_ALIASES[cleanPath]) return CANONICAL_ALIASES[cleanPath];

    // Orphan nested industry URLs duplicate /industries/:slug one-for-one.
    // Nothing links to them; they exist only because a stale sitemap published them.
    if (cleanPath.startsWith('/outdoor-media/industries/')) {
      return cleanPath.replace('/outdoor-media/industries/', '/industries/');
    }

    return cleanPath;
  };

  const autoCanonicalFromSlug = () =>
    `https://mediabuyinglondon.co.uk${canonicalPathFor(location.pathname)}`;

  // A CMS-supplied canonical still gets run through the alias map, so a stale
  // seo_pages row for a legacy path can't reintroduce a self-canonical.
  const canonicalUrl = pageData?.seo?.canonical
    ? `https://mediabuyinglondon.co.uk${canonicalPathFor(pageData.seo.canonical)}`
    : autoCanonicalFromSlug();

  // Generate Organization schema for homepage
  const generateOrganizationSchema = () => {
    if (location.pathname !== '/') return null;

    return {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": "Media Buying London",
      "url": "https://mediabuyinglondon.co.uk",
      "logo": "https://mediabuyinglondon.co.uk/favicon.png",
      "description": "London's fastest out-of-home media buying specialists",
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "London",
        "addressCountry": "GB"
      },
      "contactPoint": {
        "@type": "ContactPoint",
        "telephone": footer?.company?.phone || "+44 20 7183 1022",
        "contactType": "Customer Service",
        "areaServed": "GB"
      },
      "sameAs": [
        footer?.social?.twitter,
        footer?.social?.linkedin,
        footer?.social?.facebook
      ].filter(Boolean)
    };
  };

  // Generate WebSite schema for homepage
  const generateWebSiteSchema = () => {
    if (location.pathname !== '/') return null;

    return {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": "Media Buying London",
      "url": "https://mediabuyinglondon.co.uk",
      "description": "London's fastest out-of-home media buying specialists",
      "potentialAction": {
        "@type": "SearchAction",
        "target": "https://mediabuyinglondon.co.uk/brief?q={search_term_string}",
        "query-input": "required name=search_term_string"
      }
    };
  };

  // Generate BreadcrumbList schema
  const generateBreadcrumbSchema = () => {
    if (!pageData?.schema?.breadcrumb || pageData.schema.breadcrumb.length === 0) return null;

    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": pageData.schema.breadcrumb.map((item, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "name": item.name,
        "item": `https://mediabuyinglondon.co.uk${item.url}`
      }))
    };
  };

  // Generate FAQPage schema
  const generateFAQSchema = () => {
    if (!pageData?.schema?.faq_enabled || !pageData?.schema?.faq_items || pageData.schema.faq_items.length === 0) {
      return null;
    }

    return {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": pageData.schema.faq_items.map(item => ({
        "@type": "Question",
        "name": item.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": item.answer
        }
      }))
    };
  };

  // Collect all schemas
  const schemas = [
    generateOrganizationSchema(),
    generateWebSiteSchema(),
    generateBreadcrumbSchema(),
    generateFAQSchema()
  ].filter(Boolean);

  const noIndex = isNoIndexPath(location.pathname);

  // Everything the crawler reads out of <head> is emitted from this single
  // Helmet instance. Adding a second Helmet elsewhere silently loses its tags.
  return (
    <Helmet>
      {/* Canonical URL */}
      <link rel="canonical" href={canonicalUrl} />

      {/* Indexing directives */}
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
      <meta name="googlebot" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
      
      {/* JSON-LD Schemas */}
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
};