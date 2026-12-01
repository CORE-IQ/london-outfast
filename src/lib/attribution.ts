/**
 * Marketing attribution capture.
 *
 * On the first call per browser session we snapshot the click IDs / UTM params
 * from the landing URL, plus the landing page and referrer. A session copy
 * lives in sessionStorage; a first-touch copy lives in localStorage and is only
 * ever written once. All storage access is wrapped so private mode / blocked
 * storage never breaks the page.
 */

export const ATTRIBUTION_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'msclkid',
  'li_fat_id',
  'ttclid',
] as const;

export type AttributionParam = (typeof ATTRIBUTION_PARAMS)[number];

export type AttributionData = Partial<Record<AttributionParam, string>> & {
  landing_page: string;
  referrer: string;
  captured_at: string;
};

const SESSION_KEY = 'mbl.attr.session';
const FIRST_TOUCH_KEY = 'mbl.attr.first';

// In-memory fallback if storage is unavailable.
let memorySession: AttributionData | null = null;
let memoryFirst: AttributionData | null = null;

const safeRead = (storage: () => Storage, key: string): AttributionData | null => {
  try {
    const raw = storage().getItem(key);
    return raw ? (JSON.parse(raw) as AttributionData) : null;
  } catch {
    return null;
  }
};

const safeWrite = (storage: () => Storage, key: string, value: AttributionData) => {
  try {
    storage().setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
};

const buildSnapshot = (): AttributionData => {
  const snapshot: AttributionData = {
    landing_page: '',
    referrer: '',
    captured_at: new Date().toISOString(),
  };
  try {
    snapshot.landing_page = window.location.href;
    snapshot.referrer = document.referrer || '';
    const params = new URLSearchParams(window.location.search);
    for (const key of ATTRIBUTION_PARAMS) {
      const v = params.get(key);
      if (v) snapshot[key] = v.slice(0, 500);
    }
  } catch {
    /* ignore */
  }
  return snapshot;
};

/** Capture attribution once per session. Safe to call repeatedly. */
export const captureAttribution = (): void => {
  if (typeof window === 'undefined') return;
  try {
    let session = memorySession || safeRead(() => window.sessionStorage, SESSION_KEY);
    if (!session) {
      session = buildSnapshot();
      safeWrite(() => window.sessionStorage, SESSION_KEY, session);
    }
    memorySession = session;

    let first = memoryFirst || safeRead(() => window.localStorage, FIRST_TOUCH_KEY);
    if (!first) {
      first = session;
      safeWrite(() => window.localStorage, FIRST_TOUCH_KEY, first);
    }
    memoryFirst = first;
  } catch {
    /* ignore */
  }
};

export const getAttribution = (): {
  attribution: AttributionData | null;
  first_touch: AttributionData | null;
} => {
  captureAttribution();
  return {
    attribution: memorySession || safeRead(() => window.sessionStorage, SESSION_KEY),
    first_touch: memoryFirst || safeRead(() => window.localStorage, FIRST_TOUCH_KEY),
  };
};
