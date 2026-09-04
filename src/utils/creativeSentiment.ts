/**
 * Creative Sentiment Tester
 *
 * A deterministic, offline scoring engine for out-of-home advertising copy.
 * It reads a piece of creative the way a passer-by does — in the seconds the
 * format actually gives them — and reports back on tone, clarity, emotional
 * pull, call to action and distinctiveness.
 *
 * Everything here is pure: same input, same output, no network, no API keys.
 */

import {
  CLICHES,
  CTA_VERBS,
  IMPERATIVE_OPENERS,
  DIMINISHERS,
  INTENSIFIERS,
  JARGON,
  NEGATIONS,
  SENTIMENT_LEXICON,
  TONE_DIMENSIONS,
} from "./creativeSentimentLexicon";

export type FormatKey =
  | "roadside-48"
  | "underground-6"
  | "bus-superside"
  | "taxi-livery"
  | "dooh-full-motion"
  | "mall-6"
  | "phone-social";

export interface FormatProfile {
  key: FormatKey;
  label: string;
  /** Seconds of usable attention a typical viewer gives the site. */
  dwellSeconds: number;
  /** Comfortable word budget for that dwell time. */
  wordBudget: number;
  context: string;
}

export const FORMAT_PROFILES: FormatProfile[] = [
  {
    key: "roadside-48",
    label: "Roadside 48-sheet / billboard",
    dwellSeconds: 3,
    wordBudget: 7,
    context: "Read at speed from a moving vehicle. One idea, big type, nothing to spare.",
  },
  {
    key: "dooh-full-motion",
    label: "Digital OOH (full motion)",
    dwellSeconds: 4,
    wordBudget: 10,
    context: "A 6–10 second slot in a loop. Motion buys attention; the words still have to land fast.",
  },
  {
    key: "bus-superside",
    label: "Bus superside / T-side",
    dwellSeconds: 3.5,
    wordBudget: 9,
    context: "Seen in traffic and from the pavement, often at an angle and partly obscured.",
  },
  {
    key: "taxi-livery",
    label: "Taxi livery",
    dwellSeconds: 4,
    wordBudget: 10,
    context: "Repeated exposure across the day. Brand recognition matters more than detail.",
  },
  {
    key: "mall-6",
    label: "Shopping mall 6-sheet",
    dwellSeconds: 6,
    wordBudget: 16,
    context: "Shoppers are walking slowly and already in a buying mindset.",
  },
  {
    key: "underground-6",
    label: "London Underground 6-sheet / cross-track",
    dwellSeconds: 12,
    wordBudget: 30,
    context: "Platform dwell time is generous — the one OOH environment that rewards a longer read.",
  },
  {
    key: "phone-social",
    label: "Mobile / social companion",
    dwellSeconds: 2,
    wordBudget: 12,
    context: "Thumb-stopping window is under two seconds, but the reader can choose to linger.",
  },
];

export const DEFAULT_FORMAT: FormatKey = "roadside-48";

export interface CreativeInput {
  headline: string;
  supportingLine?: string;
  callToAction?: string;
  brand?: string;
  format?: FormatKey;
}

export type SentimentLabel = "positive" | "neutral" | "negative";

export interface SentimentResult {
  /** Normalised composite, -1 (hostile) to +1 (euphoric). */
  score: number;
  label: SentimentLabel;
  positiveWords: string[];
  negativeWords: string[];
  /** Share of words carrying emotional charge, 0–1. */
  emotionalDensity: number;
}

export interface ToneScore {
  key: string;
  label: string;
  hint: string;
  /** 0–100 presence of this territory in the copy. */
  value: number;
  matches: string[];
}

export interface CreativeMetrics {
  wordCount: number;
  characterCount: number;
  headlineWordCount: number;
  sentenceCount: number;
  avgWordLength: number;
  longWordCount: number;
  /** Seconds a typical viewer needs to read the whole thing. */
  readingSeconds: number;
  dwellSeconds: number;
  wordBudget: number;
  clicheHits: string[];
  jargonHits: string[];
  hasNumbers: boolean;
  hasBrand: boolean;
  hasContactRoute: boolean;
  isShouting: boolean;
  alliteration: string[];
}

export type FindingSeverity = "strength" | "watch" | "fix";

export interface Finding {
  id: string;
  severity: FindingSeverity;
  title: string;
  detail: string;
}

export interface PillarScores {
  glance: number;
  clarity: number;
  emotion: number;
  action: number;
  distinctiveness: number;
}

export interface CreativeAnalysis {
  score: number;
  grade: "A" | "B" | "C" | "D" | "E";
  verdict: string;
  pillars: PillarScores;
  sentiment: SentimentResult;
  tones: ToneScore[];
  metrics: CreativeMetrics;
  findings: Finding[];
  format: FormatProfile;
}

const PILLAR_WEIGHTS: Record<keyof PillarScores, number> = {
  glance: 0.3,
  clarity: 0.2,
  emotion: 0.15,
  action: 0.15,
  distinctiveness: 0.2,
};

export const PILLAR_LABELS: Record<keyof PillarScores, { label: string; hint: string }> = {
  glance: {
    label: "Glance test",
    hint: "Can it be read in the time this format actually gets?",
  },
  clarity: {
    label: "Clarity",
    hint: "Plain words, short sentences, no boardroom language.",
  },
  emotion: {
    label: "Emotional pull",
    hint: "Does the copy make anyone feel anything?",
  },
  action: {
    label: "Call to action",
    hint: "Is there a next step, and is it findable?",
  },
  distinctiveness: {
    label: "Distinctiveness",
    hint: "Branded, specific, and not a line every competitor could run.",
  },
};

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value: number, dp = 0) => {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
};

export const getFormatProfile = (key?: FormatKey): FormatProfile =>
  FORMAT_PROFILES.find((f) => f.key === key) ??
  FORMAT_PROFILES.find((f) => f.key === DEFAULT_FORMAT)!;

/** Words as the reader sees them, punctuation stripped, case preserved. */
export const tokenize = (text: string): string[] =>
  text
    .replace(/[^\p{L}\p{N}'’\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

const normalise = (word: string) => word.toLowerCase().replace(/['’-]/g, "");

const stripToAlphaNumeric = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

const DESTINATION_PATTERN =
  /(https?:\/\/\S+|www\.\S+|[a-z0-9-]+\.(?:co\.uk|org\.uk|com|org|net|io|uk|shop)\b|@[a-z0-9_.]+|\b0\d[\d\s-]{7,}\b)/gi;

/**
 * A URL, handle or phone number is one thing the eye lands on, not the three or
 * four "words" a naive split would report. Collapse them before counting.
 */
export const collapseDestinations = (text: string): string =>
  text.replace(DESTINATION_PATTERN, " link ").replace(/\s+/g, " ").trim();

export const countSyllables = (word: string): number => {
  const clean = normalise(word).replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const groups = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "")
    .match(/[aeiouy]{1,2}/g);
  return groups ? groups.length : 1;
};

const joinCopy = (input: CreativeInput) =>
  [input.headline, input.supportingLine, input.callToAction]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(". ");

/**
 * VADER-style valence scoring: lexicon hits adjusted by the negations and
 * intensifiers immediately preceding them, then squashed into -1..1.
 */
export const analyzeSentiment = (text: string): SentimentResult => {
  const tokens = tokenize(text);
  const positiveWords: string[] = [];
  const negativeWords: string[] = [];
  let sum = 0;
  let charged = 0;

  tokens.forEach((token, index) => {
    const word = normalise(token);
    const base = SENTIMENT_LEXICON[word];
    if (base === undefined) return;

    let valence = base;
    for (let back = 1; back <= 2; back += 1) {
      const priorToken = tokens[index - back];
      if (!priorToken) break;
      const prior = normalise(priorToken);
      if (NEGATIONS.has(prior)) {
        valence *= -0.85;
        break;
      }
      if (INTENSIFIERS[prior]) valence *= INTENSIFIERS[prior];
      else if (DIMINISHERS[prior]) valence *= DIMINISHERS[prior];
    }

    if (/^[A-Z]{2,}$/.test(token)) valence *= 1.15;

    sum += valence;
    charged += 1;
    if (valence > 0) positiveWords.push(token);
    else if (valence < 0) negativeWords.push(token);
  });

  const exclamations = (text.match(/!/g) || []).length;
  if (exclamations && sum !== 0) sum += Math.sign(sum) * Math.min(exclamations, 3) * 0.25;

  const score = sum === 0 ? 0 : sum / Math.sqrt(sum * sum + 15);
  const label: SentimentLabel = score >= 0.15 ? "positive" : score <= -0.15 ? "negative" : "neutral";

  return {
    score: round(score, 3),
    label,
    positiveWords,
    negativeWords,
    emotionalDensity: tokens.length ? round(charged / tokens.length, 3) : 0,
  };
};

export const analyzeTones = (text: string): ToneScore[] => {
  const tokens = tokenize(text).map(normalise);
  const total = Math.max(tokens.length, 1);

  return TONE_DIMENSIONS.map(({ key, label, hint, words }) => {
    const wordSet = new Set(words);
    const matches = tokens.filter((token) => wordSet.has(token));
    const unique = Array.from(new Set(matches));
    // A quarter of the copy sitting in one territory is a full-strength signal.
    const value = clamp(Math.round((matches.length / total) * 400));
    return { key, label, hint, value, matches: unique };
  }).sort((a, b) => b.value - a.value);
};

const findCliches = (text: string): string[] => {
  const flat = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  return CLICHES.filter((phrase) => flat.includes(phrase));
};

const findAlliteration = (tokens: string[]): string[] => {
  const pairs: string[] = [];
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const a = normalise(tokens[i]);
    const b = normalise(tokens[i + 1]);
    // "Scalable solutions" alliterates. It is still not a good line.
    if (JARGON.has(a) || JARGON.has(b)) continue;
    if (a.length > 2 && b.length > 2 && a[0] === b[0]) {
      pairs.push(`${tokens[i]} ${tokens[i + 1]}`);
    }
  }
  return pairs;
};

const buildMetrics = (input: CreativeInput, profile: FormatProfile): CreativeMetrics => {
  const copy = joinCopy(input);
  const readable = collapseDestinations(copy);
  const tokens = tokenize(readable);
  const headlineTokens = tokenize(collapseDestinations(input.headline ?? ""));
  const brand = (input.brand ?? "").trim();

  const sentences = readable.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const syllables = tokens.reduce((sum, token) => sum + countSyllables(token), 0);
  const letters = tokens.reduce((sum, token) => sum + normalise(token).length, 0);
  const longWordCount = tokens.filter((token) => countSyllables(token) >= 3).length;

  const alphaTokens = tokens.filter((token) => /\p{L}/u.test(token));
  const shoutingTokens = alphaTokens.filter((token) => token === token.toUpperCase());

  return {
    wordCount: tokens.length,
    characterCount: copy.length,
    headlineWordCount: headlineTokens.length,
    sentenceCount: sentences.length,
    avgWordLength: tokens.length ? round(letters / tokens.length, 1) : 0,
    longWordCount,
    // Display copy is read at roughly 2.5 words per second, slower when the
    // words themselves are long.
    readingSeconds: tokens.length
      ? round(tokens.length / 2.5 + Math.max(0, syllables / tokens.length - 1.5) * 0.6, 1)
      : 0,
    dwellSeconds: profile.dwellSeconds,
    wordBudget: profile.wordBudget,
    clicheHits: findCliches(readable),
    jargonHits: Array.from(new Set(tokens.map(normalise).filter((token) => JARGON.has(token)))),
    hasNumbers: /\d/.test(copy),
    // Match on letters and digits alone, so "bergmans.co.uk" still counts as
    // naming Bergman's.
    hasBrand: Boolean(brand) && stripToAlphaNumeric(copy).includes(stripToAlphaNumeric(brand)),
    hasContactRoute:
      /(https?:\/\/|www\.|\.co\.uk|\.com|\.org|\.net|@[a-z0-9_]+|\b0\d[\d\s-]{7,})/i.test(copy) ||
      /\bsearch\b/i.test(copy),
    isShouting: alphaTokens.length >= 4 && shoutingTokens.length === alphaTokens.length,
    alliteration: findAlliteration(tokens),
  };
};

const scoreGlance = (metrics: CreativeMetrics): number => {
  if (!metrics.wordCount) return 0;
  const ratio = metrics.readingSeconds / metrics.dwellSeconds;
  if (ratio <= 0.6) return 100;
  if (ratio <= 1) return round(100 - ((ratio - 0.6) / 0.4) * 25);
  if (ratio <= 2) return round(75 - (ratio - 1) * 45);
  return clamp(round(30 - (ratio - 2) * 15));
};

const scoreClarity = (metrics: CreativeMetrics): number => {
  if (!metrics.wordCount) return 0;
  let score = 100;
  const longRatio = metrics.longWordCount / metrics.wordCount;
  if (longRatio > 0.2) score -= (longRatio - 0.2) * 150;
  if (metrics.avgWordLength > 5.5) score -= (metrics.avgWordLength - 5.5) * 12;

  const wordsPerSentence = metrics.wordCount / Math.max(metrics.sentenceCount, 1);
  if (wordsPerSentence > 12) score -= (wordsPerSentence - 12) * 3;

  score -= metrics.jargonHits.length * 10;
  if (metrics.isShouting) score -= 10;
  return clamp(round(score));
};

export const opensWithImperative = (headline: string): boolean => {
  const [first] = tokenize(headline).map(normalise);
  return Boolean(first) && (IMPERATIVE_OPENERS.has(first) || CTA_VERBS.has(first));
};

const scoreEmotion = (
  sentiment: SentimentResult,
  tones: ToneScore[],
  text: string,
  headline: string,
): number => {
  let score = clamp(sentiment.emotionalDensity * 320);
  const topTone = tones[0]?.value ?? 0;
  score += Math.min(topTone, 60) * 0.3;
  // Talking to someone, or asking them something, is emotional work the
  // lexicon alone will not see.
  if (/\byou\b|\byour\b|\byours\b|\byou're\b/i.test(text)) score += 8;
  if (/\?/.test(text)) score += 6;
  if (opensWithImperative(headline)) score += 14;
  if (sentiment.score > 0) score += sentiment.score * 10;
  else if (sentiment.score < -0.25) score -= 12;
  return clamp(round(score));
};

const scoreAction = (input: CreativeInput, metrics: CreativeMetrics): number => {
  const ctaText = (input.callToAction ?? "").trim();
  const ctaTokens = tokenize(ctaText).map(normalise);
  const allTokens = tokenize(joinCopy(input)).map(normalise);
  const hasVerb = allTokens.some((token) => CTA_VERBS.has(token));

  if (!ctaText && !hasVerb && !metrics.hasContactRoute) return 15;

  let score = 20;
  if (ctaText) score += 30;
  if (hasVerb) score += 25;
  if (metrics.hasContactRoute) score += 20;
  if (ctaTokens.length && ctaTokens.length <= 5) score += 10;
  else if (ctaTokens.length > 8) score -= 10;
  return clamp(round(score));
};

const scoreDistinctiveness = (input: CreativeInput, metrics: CreativeMetrics): number => {
  let score = 70;
  if (metrics.hasBrand) score += 20;
  else if ((input.brand ?? "").trim()) score -= 25;
  else score -= 15;

  score -= metrics.clicheHits.length * 14;
  score -= metrics.jargonHits.length * 6;
  if (metrics.hasNumbers) score += 8;
  if (metrics.alliteration.length) score += 6;
  if (/\?/.test(joinCopy(input))) score += 4;
  return clamp(round(score));
};

const gradeFor = (score: number): CreativeAnalysis["grade"] => {
  if (score >= 85) return "A";
  if (score >= 75) return "B";
  if (score >= 65) return "C";
  if (score >= 50) return "D";
  return "E";
};

const verdictFor = (score: number, profile: FormatProfile): string => {
  if (score >= 85) return `Ready to run. This reads cleanly in the ${profile.dwellSeconds}s a ${profile.label} gets.`;
  if (score >= 75) return "Strong. A round of tightening would make it sharper still.";
  if (score >= 65) return "Workable, but it is asking the viewer to do too much of the work.";
  if (score >= 50) return "Not there yet. The idea may be sound; the execution is losing it.";
  return "Start again. In this format the message will not land at all.";
};

const buildFindings = (
  input: CreativeInput,
  metrics: CreativeMetrics,
  sentiment: SentimentResult,
  tones: ToneScore[],
  pillars: PillarScores,
  profile: FormatProfile,
): Finding[] => {
  const findings: Finding[] = [];
  const over = metrics.wordCount - metrics.wordBudget;

  if (metrics.wordCount === 0) {
    return [
      {
        id: "empty",
        severity: "fix",
        title: "Nothing to test yet",
        detail: "Add a headline and run it again.",
      },
    ];
  }

  if (over > 0) {
    findings.push({
      id: "word-budget",
      severity: over > metrics.wordBudget * 0.5 ? "fix" : "watch",
      title: `${over} word${over === 1 ? "" : "s"} over budget`,
      detail: `${profile.label} gives you about ${profile.dwellSeconds}s — roughly ${metrics.wordBudget} words. Yours takes ${metrics.readingSeconds}s to read.`,
    });
  } else if (pillars.glance >= 90) {
    findings.push({
      id: "glance-pass",
      severity: "strength",
      title: "Passes the glance test",
      detail: `${metrics.wordCount} words reads in about ${metrics.readingSeconds}s, comfortably inside the ${profile.dwellSeconds}s this format gives you.`,
    });
  }

  if (metrics.headlineWordCount > 8) {
    findings.push({
      id: "long-headline",
      severity: "watch",
      title: "The headline is doing too much",
      detail: `${metrics.headlineWordCount} words in the headline. Move the detail into a supporting line and let the headline carry one idea.`,
    });
  }

  if (metrics.jargonHits.length) {
    findings.push({
      id: "jargon",
      severity: "fix",
      title: "Boardroom language on a poster",
      detail: `Replace ${metrics.jargonHits.map((w) => `"${w}"`).join(", ")} with words people say out loud.`,
    });
  }

  if (metrics.clicheHits.length) {
    findings.push({
      id: "cliche",
      severity: "fix",
      title: "Lines your competitors could run",
      detail: `${metrics.clicheHits.map((p) => `"${p}"`).join(", ")} appear on hundreds of other sites. Say what only you can say.`,
    });
  }

  if (!metrics.hasBrand) {
    findings.push({
      id: "brand",
      severity: (input.brand ?? "").trim() ? "fix" : "watch",
      title: "No brand in the copy",
      detail:
        "Recall collapses when the audience remembers the joke but not who told it. Make sure the brand is present in the copy or unmistakable in the artwork.",
    });
  }

  if (pillars.action <= 30) {
    findings.push({
      id: "no-cta",
      severity: "fix",
      title: "No next step",
      detail: "Give one route on — a short URL, a search term, a scan prompt. One, not three.",
    });
  } else if (metrics.hasContactRoute && pillars.action >= 80) {
    findings.push({
      id: "cta-strong",
      severity: "strength",
      title: "Clear route on",
      detail: "There is an action verb and a findable destination. That is all a poster needs.",
    });
  }

  if (sentiment.emotionalDensity < 0.08) {
    findings.push({
      id: "flat",
      severity: "watch",
      title: "Emotionally flat",
      detail: "The copy is informational rather than felt. OOH is a feeling medium — one charged word changes the read.",
    });
  }

  if (sentiment.score <= -0.35) {
    findings.push({
      id: "negative",
      severity: "watch",
      title: "Negative overall tone",
      detail: "Deliberate for public-health or warning work. If this is a consumer brand, check the mood you are leaving behind.",
    });
  }

  if (metrics.isShouting) {
    findings.push({
      id: "shouting",
      severity: "watch",
      title: "Set entirely in capitals",
      detail: "All-caps loses word-shape recognition and slows reading at distance. Use it for a word, not a paragraph.",
    });
  }

  const dominant = tones[0];
  if (dominant && dominant.value >= 40) {
    findings.push({
      id: `tone-${dominant.key}`,
      severity: "strength",
      title: `Leads with ${dominant.label.toLowerCase()}`,
      detail: dominant.hint,
    });
  }

  if (metrics.alliteration.length) {
    findings.push({
      id: "alliteration",
      severity: "strength",
      title: "Sound worth reading twice",
      detail: `"${metrics.alliteration[0]}" gives the line rhythm — memorable at speed.`,
    });
  }

  const order: Record<FindingSeverity, number> = { fix: 0, watch: 1, strength: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
};

export const analyzeCreative = (input: CreativeInput): CreativeAnalysis => {
  const profile = getFormatProfile(input.format);
  const copy = collapseDestinations(joinCopy(input));
  const metrics = buildMetrics(input, profile);
  const sentiment = analyzeSentiment(copy);
  const tones = analyzeTones(copy);

  const pillars: PillarScores = {
    glance: scoreGlance(metrics),
    clarity: scoreClarity(metrics),
    emotion: scoreEmotion(sentiment, tones, copy, input.headline ?? ""),
    action: scoreAction(input, metrics),
    distinctiveness: scoreDistinctiveness(input, metrics),
  };

  const score = metrics.wordCount
    ? clamp(
        round(
          (Object.keys(pillars) as (keyof PillarScores)[]).reduce(
            (total, key) => total + pillars[key] * PILLAR_WEIGHTS[key],
            0,
          ),
        ),
      )
    : 0;

  return {
    score,
    grade: gradeFor(score),
    verdict: metrics.wordCount ? verdictFor(score, profile) : "Add a headline to get a score.",
    pillars,
    sentiment,
    tones,
    metrics,
    findings: buildFindings(input, metrics, sentiment, tones, pillars, profile),
    format: profile,
  };
};

export interface CreativeComparison {
  winner: "a" | "b" | "tie";
  margin: number;
  pillarDeltas: { key: keyof PillarScores; label: string; delta: number }[];
  summary: string;
}

/** Head-to-head between two routes, for when the argument is about taste. */
export const compareCreatives = (
  a: CreativeAnalysis,
  b: CreativeAnalysis,
): CreativeComparison => {
  const margin = Math.abs(a.score - b.score);
  const winner = margin < 3 ? "tie" : a.score > b.score ? "a" : "b";

  const pillarDeltas = (Object.keys(a.pillars) as (keyof PillarScores)[])
    .map((key) => ({
      key,
      label: PILLAR_LABELS[key].label,
      delta: a.pillars[key] - b.pillars[key],
    }))
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

  const biggest = pillarDeltas[0];
  const summary =
    winner === "tie"
      ? `Too close to call — ${margin} point${margin === 1 ? "" : "s"} between them. Pick on craft, or test them in market.`
      : `Route ${winner.toUpperCase()} wins by ${margin} points, mostly on ${biggest.label.toLowerCase()}.`;

  return { winner, margin, pillarDeltas, summary };
};
