// Shared option lists for the /brief form and the BriefQuickStart widget.
// Labels double as query-string values (?area=..&budget=..&env=..).

export const AREA_OPTIONS = [
  'All London',
  'Central London',
  'City',
  'West End',
  'Canary Wharf',
  'East',
  'North',
  'South',
  'West',
  'Heathrow',
  'Outside London',
] as const;

export const ENVIRONMENT_OPTIONS = [
  'Roadside / billboards',
  'London Underground',
  'Rail',
  'Bus',
  'Taxi',
  'Airport',
  'Shopping centres',
  'Street furniture',
  'Experiential',
  'Not sure – advise me',
] as const;

export const FORMAT_PREFERENCE_OPTIONS = ['Static', 'Digital', 'Both', 'Not sure'] as const;

export const GO_LIVE_OPTIONS = [
  { label: 'ASAP', value: 'asap' },
  { label: 'In 1–3 months', value: '1_3_months' },
  { label: 'In 3–6 months', value: '3_6_months' },
  { label: 'Specific date', value: 'date' },
] as const;

export type GoLiveWindow = (typeof GO_LIVE_OPTIONS)[number]['value'];

export const BUDGET_OPTIONS = [
  { label: 'Under £5k', amount: 2500 },
  { label: '£5k–£15k', amount: 10000 },
  { label: '£15k–£50k', amount: 30000 },
  { label: '£50k–£150k', amount: 100000 },
  { label: '£150k+', amount: 150000 },
  { label: 'Not sure yet', amount: null },
] as const;

export const BUDGET_LABELS: string[] = BUDGET_OPTIONS.map((b) => b.label);

export const budgetAmountFor = (label: string): number | null =>
  BUDGET_OPTIONS.find((b) => b.label === label)?.amount ?? null;

export const OBJECTIVE_OPTIONS = [
  'Brand awareness',
  'Product launch',
  'Drive footfall',
  'Event / ticket sales',
  'Recruitment',
  'Other',
] as const;

export const ARTWORK_OPTIONS = ['Ready', 'In development', 'Need creative support'] as const;

/** Normalise a label from a URL (tolerates hyphen vs en dash and case differences). */
const norm = (s: string) => s.toLowerCase().replace(/[–—-]/g, '-').replace(/\s+/g, ' ').trim();

export const matchOptions = (raw: string | null, options: readonly string[]): string[] => {
  if (!raw) return [];
  const wanted = raw.split(',').map(norm).filter(Boolean);
  return options.filter((o) => wanted.includes(norm(o)));
};

/** Best-guess environment chip for a media format name/slug (used to prefill from format pages). */
export const envForFormat = (text: string | undefined | null): string[] => {
  const t = (text || '').toLowerCase();
  const rules: [RegExp, string][] = [
    [/tube|underground|tfl|escalator|platform/, 'London Underground'],
    [/\bbus\b|bus-side|t-side|mega rear|bus rear/, 'Bus'],
    [/taxi|cab/, 'Taxi'],
    [/rail|station|overground/, 'Rail'],
    [/airport|heathrow|gatwick|city airport/, 'Airport'],
    [/mall|shopping|retail/, 'Shopping centres'],
    [/6[- ]?sheet|shelter|kiosk|street|phone box|link/, 'Street furniture'],
    [/billboard|48[- ]?sheet|96[- ]?sheet|d48|roadside|landmark|spectacular/, 'Roadside / billboards'],
    [/ambient|experiential|sampling|projection/, 'Experiential'],
  ];
  const hit = rules.find(([re]) => re.test(t));
  return hit ? [hit[1]] : [];
};
