/**
 * Word lists powering the Creative Sentiment Tester.
 *
 * Valences run -3 (hostile) to +3 (euphoric) and are tuned for advertising copy
 * rather than general prose: "free", "exclusive" and "guaranteed" carry more
 * weight on a poster than they would in a novel.
 */

export const SENTIMENT_LEXICON: Record<string, number> = {
  // Strongly positive
  amazing: 3, brilliant: 3, extraordinary: 3, incredible: 3, love: 3, magic: 3,
  magical: 3, perfect: 3, spectacular: 3, stunning: 3, unbeatable: 3, unforgettable: 3,
  unmissable: 3, wonderful: 3, best: 3, free: 3,

  // Positive
  award: 2, awarded: 2, beautiful: 2, better: 2, bold: 2, bright: 2, celebrate: 2,
  champion: 2, clever: 2, confident: 2, delicious: 2, delight: 2, easy: 2, effortless: 2,
  elegant: 2, enjoy: 2, exciting: 2, exclusive: 2, expert: 2, fast: 2, favourite: 2,
  fresh: 2, fun: 2, generous: 2, genuine: 2, good: 2, great: 2, guaranteed: 2, happy: 2,
  healthy: 2, honest: 2, improve: 2, inspiring: 2, joy: 2, kind: 2, leading: 2, lovely: 2,
  lucky: 2, natural: 2, powerful: 2, premium: 2, proud: 2, quality: 2, reliable: 2,
  reward: 2, rich: 2, safe: 2, save: 2, savings: 2, secure: 2, simple: 2, smart: 2,
  smooth: 2, strong: 2, success: 2, super: 2, sustainable: 2, tasty: 2, trusted: 2,
  useful: 2, value: 2, warm: 2, welcome: 2, win: 2, winner: 2, worth: 2,

  // Mildly positive
  affordable: 1, calm: 1, clean: 1, comfortable: 1, discover: 1, fair: 1, feel: 1,
  fit: 1, gift: 1, help: 1, hope: 1, light: 1, local: 1, modern: 1, more: 1, new: 1,
  nice: 1, open: 1, plus: 1, ready: 1, real: 1, share: 1, together: 1, treat: 1, yes: 1,

  // Mildly negative
  busy: -1, complicated: -1, cost: -1, expensive: -1, hard: -1, late: -1, less: -1,
  old: -1, slow: -1, small: -1, stop: -1, wait: -1, waste: -1, weak: -1,

  // Negative
  afraid: -2, angry: -2, annoying: -2, awful: -2, bad: -2, boring: -2, broken: -2,
  cheap: -2, confusing: -2, danger: -2, dangerous: -2, difficult: -2, disappointing: -2,
  dull: -2, fail: -2, failure: -2, fear: -2, hate: -2, lose: -2, losing: -2, loss: -2,
  miss: -2, mistake: -2, pain: -2, painful: -2, poor: -2, problem: -2, risk: -2,
  sad: -2, sorry: -2, stress: -2, stressful: -2, tired: -2, trouble: -2, ugly: -2,
  unfair: -2, worry: -2, worse: -2, wrong: -2,

  // Strongly negative
  crisis: -3, disaster: -3, disgusting: -3, horrible: -3, terrible: -3, tragedy: -3,
  useless: -3, worst: -3,
};

export const NEGATIONS = new Set([
  "not", "no", "never", "none", "nothing", "nowhere", "neither", "nor", "cannot",
  "cant", "dont", "doesnt", "didnt", "wont", "wouldnt", "isnt", "arent", "wasnt",
  "werent", "havent", "hasnt", "hadnt", "without",
]);

export const INTENSIFIERS: Record<string, number> = {
  absolutely: 1.4, completely: 1.3, extremely: 1.5, incredibly: 1.4, more: 1.2,
  most: 1.3, really: 1.3, seriously: 1.3, so: 1.2, totally: 1.3, truly: 1.3,
  utterly: 1.4, very: 1.3,
};

export const DIMINISHERS: Record<string, number> = {
  almost: 0.7, barely: 0.5, fairly: 0.7, hardly: 0.5, kind: 0.7, mostly: 0.8,
  partly: 0.7, pretty: 0.8, quite: 0.8, rather: 0.8, slightly: 0.6, somewhat: 0.6,
};

/** Emotional territories a piece of creative can occupy. */
export const TONE_DIMENSIONS: { key: string; label: string; hint: string; words: string[] }[] = [
  {
    key: "urgency",
    label: "Urgency",
    hint: "Pushes an immediate decision — powerful in short bursts, exhausting if it is the only note.",
    words: [
      "now", "today", "tonight", "hurry", "quick", "quickly", "fast", "instant",
      "instantly", "deadline", "ends", "ending", "last", "final", "limited", "closing",
      "soon", "countdown", "before", "while", "left", "act",
    ],
  },
  {
    key: "trust",
    label: "Trust",
    hint: "Reassurance and credibility — the backbone of finance, health and B2B creative.",
    words: [
      "trusted", "trust", "guaranteed", "guarantee", "certified", "approved", "proven",
      "official", "secure", "safe", "protected", "insured", "expert", "experts",
      "established", "since", "accredited", "regulated", "honest", "transparent",
      "reliable", "recommended", "rated",
    ],
  },
  {
    key: "excitement",
    label: "Excitement",
    hint: "Energy and spectacle — earns attention on large-format and full-motion sites.",
    words: [
      "amazing", "incredible", "spectacular", "wow", "epic", "huge", "massive",
      "unforgettable", "unmissable", "thrill", "thrilling", "adventure", "wild",
      "electric", "explosive", "launch", "launching", "celebrate", "party", "live",
    ],
  },
  {
    key: "exclusivity",
    label: "Exclusivity",
    hint: "Status and scarcity — lifts premium brands, jars with value-led propositions.",
    words: [
      "exclusive", "exclusively", "private", "members", "membership", "invitation",
      "invite", "select", "selected", "rare", "limited", "bespoke", "premium", "luxury",
      "handmade", "crafted", "reserve", "reserved", "elite", "signature", "first",
    ],
  },
  {
    key: "warmth",
    label: "Warmth",
    hint: "Human, relatable, community-minded — travels well on street furniture and transit.",
    words: [
      "you", "your", "yours", "we", "our", "us", "together", "family", "friends",
      "neighbours", "community", "home", "welcome", "share", "care", "caring", "kind",
      "love", "loved", "hello", "everyone", "local", "london", "londoners",
    ],
  },
  {
    key: "humour",
    label: "Humour",
    hint: "Wit and wordplay — the single most shared quality in British OOH.",
    words: [
      "oops", "awkward", "cheeky", "silly", "ridiculous", "nonsense", "obviously",
      "apparently", "probably", "sorry", "whoops", "ish", "meh", "actually", "honestly",
      "unlike", "except", "almost",
    ],
  },
  {
    key: "anxiety",
    label: "Anxiety",
    hint: "Fear, loss and warning — legitimate for public health, risky for consumer brands.",
    words: [
      "danger", "dangerous", "risk", "risky", "warning", "beware", "avoid", "stop",
      "worry", "worried", "fear", "afraid", "problem", "crisis", "emergency", "threat",
      "loss", "lose", "losing", "missing", "mistake", "wrong", "failure", "fail",
    ],
  },
];

/** Verbs that turn a statement into an instruction. */
export const CTA_VERBS = new Set([
  "book", "buy", "call", "claim", "click", "come", "compare", "discover", "download",
  "enter", "explore", "find", "follow", "get", "go", "grab", "join", "learn", "meet",
  "order", "play", "register", "reserve", "save", "scan", "search", "see", "shop",
  "start", "stream", "subscribe", "swipe", "switch", "tap", "taste", "text", "try",
  "unlock", "upgrade", "visit", "vote", "watch",
]);

/**
 * Verbs that commonly open an imperative line. A poster that tells you to do
 * something is doing emotional work a valence lexicon cannot see.
 */
export const IMPERATIVE_OPENERS = new Set([
  "ask", "back", "beat", "believe", "breathe", "bring", "choose", "dare", "dream",
  "drink", "drive", "eat", "escape", "expect", "feel", "forget", "give", "imagine",
  "keep", "know", "leave", "let", "listen", "live", "look", "love", "make", "meet",
  "move", "open", "pick", "put", "remember", "ride", "run", "say", "see", "sleep",
  "stay", "stop", "take", "talk", "taste", "tell", "think", "trust", "wake", "walk",
  "wave", "welcome", "work",
]);

/** Phrases that read as filler on a poster. */
export const CLICHES = [
  "world class",
  "best in class",
  "cutting edge",
  "state of the art",
  "next level",
  "game changer",
  "game changing",
  "one stop shop",
  "think outside the box",
  "unleash the power",
  "take it to the next level",
  "solutions provider",
  "value added",
  "synergy",
  "paradigm shift",
  "revolutionary new",
  "second to none",
  "like never before",
  "the future is here",
  "we are passionate about",
];

/** Words that make sense in a boardroom and nowhere else. */
export const JARGON = new Set([
  "leverage", "synergy", "synergies", "utilise", "utilize", "optimise", "optimize",
  "streamline", "scalable", "holistic", "bandwidth", "actionable", "deliverables",
  "ecosystem", "onboarding", "touchpoint", "touchpoints", "stakeholder", "stakeholders",
  "solutions", "innovative", "disruptive", "seamless", "robust", "bespokely",
  "end-to-end", "best-of-breed", "omnichannel", "frictionless",
]);
