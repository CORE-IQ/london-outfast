import { describe, it, expect } from "vitest";
import {
  analyzeCreative,
  collapseDestinations,
  analyzeSentiment,
  analyzeTones,
  compareCreatives,
  opensWithImperative,
  countSyllables,
  getFormatProfile,
  tokenize,
  type CreativeInput,
} from "@/utils/creativeSentiment";

const creative = (overrides: Partial<CreativeInput> = {}): CreativeInput => ({
  headline: "Nice one, London",
  format: "roadside-48",
  ...overrides,
});

describe("tokenize", () => {
  it("strips punctuation but keeps hyphens and apostrophes", () => {
    expect(tokenize("Don't stop — it's 48-sheet time!")).toEqual([
      "Don't", "stop", "it's", "48-sheet", "time",
    ]);
  });
  it("returns an empty array for whitespace", () => {
    expect(tokenize("   ")).toEqual([]);
  });
});

describe("countSyllables", () => {
  it("counts short words as one", () => {
    expect(countSyllables("bus")).toBe(1);
    expect(countSyllables("stop")).toBe(1);
  });
  it("counts multi-syllable words", () => {
    expect(countSyllables("advertising")).toBeGreaterThanOrEqual(3);
    expect(countSyllables("London")).toBe(2);
  });
  it("ignores empty input", () => {
    expect(countSyllables("")).toBe(0);
  });
});

describe("analyzeSentiment", () => {
  it("reads praise as positive", () => {
    const result = analyzeSentiment("A brilliant, beautiful new home for great coffee");
    expect(result.label).toBe("positive");
    expect(result.score).toBeGreaterThan(0.3);
  });

  it("reads complaint as negative", () => {
    const result = analyzeSentiment("Terrible service, awful coffee, a disaster");
    expect(result.label).toBe("negative");
    expect(result.score).toBeLessThan(-0.3);
  });

  it("flips valence after a negation", () => {
    const plain = analyzeSentiment("good coffee");
    const negated = analyzeSentiment("not good coffee");
    expect(plain.score).toBeGreaterThan(0);
    expect(negated.score).toBeLessThan(0);
  });

  it("amplifies with an intensifier", () => {
    const plain = analyzeSentiment("good coffee");
    const loud = analyzeSentiment("extremely good coffee");
    expect(loud.score).toBeGreaterThan(plain.score);
  });

  it("softens with a diminisher", () => {
    const plain = analyzeSentiment("good coffee");
    const soft = analyzeSentiment("slightly good coffee");
    expect(soft.score).toBeLessThan(plain.score);
  });

  it("treats copy with no charged words as neutral", () => {
    const result = analyzeSentiment("Doors from six until eleven");
    expect(result.label).toBe("neutral");
    expect(result.score).toBe(0);
    expect(result.emotionalDensity).toBe(0);
  });

  it("reports emotional density as a share of all words", () => {
    const result = analyzeSentiment("great");
    expect(result.emotionalDensity).toBe(1);
  });
});

describe("analyzeTones", () => {
  it("puts urgency on top for deadline copy", () => {
    const [top] = analyzeTones("Last chance. Ends today. Hurry.");
    expect(top.key).toBe("urgency");
    expect(top.value).toBeGreaterThan(0);
  });

  it("puts trust on top for reassurance copy", () => {
    const [top] = analyzeTones("Trusted, certified and regulated experts");
    expect(top.key).toBe("trust");
  });

  it("returns every dimension, sorted by strength", () => {
    const tones = analyzeTones("Exclusive members club");
    expect(tones).toHaveLength(7);
    expect(tones[0].value).toBeGreaterThanOrEqual(tones[6].value);
  });

  it("lists unique matched words only", () => {
    const [top] = analyzeTones("Now now now");
    expect(top.matches).toEqual(["now"]);
  });
});

describe("collapseDestinations", () => {
  it("counts a URL as one glance unit", () => {
    expect(collapseDestinations("Visit bergmans.co.uk")).toBe("Visit link");
    expect(tokenize(collapseDestinations("Visit bergmans.co.uk"))).toHaveLength(2);
  });
  it("collapses handles and phone numbers", () => {
    expect(collapseDestinations("Follow @bergmans")).toBe("Follow link");
    expect(collapseDestinations("Call 020 7946 0123")).toBe("Call link");
  });
  it("leaves ordinary copy alone", () => {
    expect(collapseDestinations("Wake up, Waterloo")).toBe("Wake up, Waterloo");
  });
  it("stops a URL from splitting the copy into sentences", () => {
    const result = analyzeCreative({
      headline: "Wake up, Waterloo",
      callToAction: "Visit bergmans.co.uk",
      format: "roadside-48",
    });
    expect(result.metrics.sentenceCount).toBe(2);
  });
  it("counts the brand as present when it only appears in the URL", () => {
    const result = analyzeCreative({
      headline: "Wake up, Waterloo",
      callToAction: "Visit bergmans.co.uk",
      brand: "Bergman's",
      format: "roadside-48",
    });
    expect(result.metrics.hasBrand).toBe(true);
  });
});

describe("analyzeCreative — glance test", () => {
  it("rewards copy that fits the format's dwell time", () => {
    const result = analyzeCreative(creative({ headline: "Wake up, London" }));
    expect(result.pillars.glance).toBe(100);
    expect(result.findings.some((f) => f.id === "glance-pass")).toBe(true);
  });

  it("penalises a paragraph on a billboard", () => {
    const long = analyzeCreative(
      creative({
        headline:
          "Our comprehensive range of financial planning services has been carefully designed to help hardworking London families protect everything they have worked so hard to build over many years",
      }),
    );
    expect(long.pillars.glance).toBeLessThan(30);
    expect(long.findings.some((f) => f.id === "word-budget")).toBe(true);
  });

  it("scores the same copy higher on a long-dwell format", () => {
    const copy = {
      headline: "Twelve seconds is long enough to explain why our fares are cheaper",
    };
    const billboard = analyzeCreative(creative({ ...copy, format: "roadside-48" }));
    const platform = analyzeCreative(creative({ ...copy, format: "underground-6" }));
    expect(platform.pillars.glance).toBeGreaterThan(billboard.pillars.glance);
  });

  it("uses the roadside profile when the format is unknown", () => {
    expect(getFormatProfile(undefined).key).toBe("roadside-48");
  });
});

describe("analyzeCreative — clarity", () => {
  it("flags boardroom jargon", () => {
    const result = analyzeCreative(
      creative({ headline: "Scalable omnichannel solutions", brand: "Acme" }),
    );
    expect(result.metrics.jargonHits.length).toBeGreaterThan(0);
    expect(result.findings.some((f) => f.id === "jargon")).toBe(true);
  });

  it("flags cliches", () => {
    const result = analyzeCreative(creative({ headline: "A world class game changer" }));
    expect(result.metrics.clicheHits).toContain("world class");
    expect(result.findings.some((f) => f.id === "cliche")).toBe(true);
  });

  it("flags all-caps copy", () => {
    const result = analyzeCreative(creative({ headline: "BUY NOW BEFORE IT ENDS" }));
    expect(result.metrics.isShouting).toBe(true);
    expect(result.findings.some((f) => f.id === "shouting")).toBe(true);
  });

  it("does not call mixed-case copy shouting", () => {
    const result = analyzeCreative(creative({ headline: "Buy now before it ends" }));
    expect(result.metrics.isShouting).toBe(false);
  });
});

describe("analyzeCreative — call to action", () => {
  it("scores copy with no route on as weak", () => {
    const result = analyzeCreative(creative({ headline: "A rather lovely sofa" }));
    expect(result.pillars.action).toBeLessThanOrEqual(30);
    expect(result.findings.some((f) => f.id === "no-cta")).toBe(true);
  });

  it("rewards a verb plus a destination", () => {
    const result = analyzeCreative(
      creative({ headline: "A rather lovely sofa", callToAction: "Visit sofa.co.uk" }),
    );
    expect(result.pillars.action).toBeGreaterThanOrEqual(80);
    expect(result.metrics.hasContactRoute).toBe(true);
  });

  it("treats a search prompt as a destination", () => {
    const result = analyzeCreative(
      creative({ headline: "Cheaper fares", callToAction: "Search Rail Deals" }),
    );
    expect(result.metrics.hasContactRoute).toBe(true);
  });
});

describe("analyzeCreative — distinctiveness", () => {
  it("rewards copy that names the brand", () => {
    const branded = analyzeCreative(
      creative({ headline: "Bergman's does breakfast", brand: "Bergman's" }),
    );
    const unbranded = analyzeCreative(
      creative({ headline: "We do breakfast", brand: "Bergman's" }),
    );
    expect(branded.metrics.hasBrand).toBe(true);
    expect(branded.pillars.distinctiveness).toBeGreaterThan(unbranded.pillars.distinctiveness);
    expect(unbranded.findings.some((f) => f.id === "brand")).toBe(true);
  });

  it("matches the brand regardless of case", () => {
    const result = analyzeCreative(creative({ headline: "BERGMAN'S IS OPEN", brand: "Bergman's" }));
    expect(result.metrics.hasBrand).toBe(true);
  });

  it("notices alliteration", () => {
    const result = analyzeCreative(creative({ headline: "Bigger, bolder breakfasts" }));
    expect(result.metrics.alliteration.length).toBeGreaterThan(0);
  });
});

describe("opensWithImperative", () => {
  it("recognises an instruction", () => {
    expect(opensWithImperative("Wake up, Waterloo")).toBe(true);
    expect(opensWithImperative("Visit us today")).toBe(true);
  });
  it("does not fire on a statement", () => {
    expect(opensWithImperative("Our sofas are lovely")).toBe(false);
    expect(opensWithImperative("")).toBe(false);
  });
  it("lifts emotional pull", () => {
    const instruction = analyzeCreative(creative({ headline: "Wake up, Waterloo" }));
    const statement = analyzeCreative(creative({ headline: "Waterloo wakes up" }));
    expect(instruction.pillars.emotion).toBeGreaterThan(statement.pillars.emotion);
  });
});

describe("alliteration", () => {
  it("is not credited when the words are jargon", () => {
    const result = analyzeCreative(creative({ headline: "Scalable solutions await" }));
    expect(result.metrics.alliteration).toHaveLength(0);
    expect(result.findings.some((f) => f.id === "alliteration")).toBe(false);
  });
});

describe("analyzeCreative — overall", () => {
  it("scores a well-built poster above a badly built one", () => {
    const good = analyzeCreative({
      headline: "Wake up, Waterloo",
      supportingLine: "Fresh coffee from 6am",
      callToAction: "Visit bergmans.co.uk",
      brand: "Bergman's",
      format: "roadside-48",
    });
    const bad = analyzeCreative({
      headline:
        "Bergman's is a world class provider of innovative beverage solutions leveraging scalable omnichannel touchpoints for discerning stakeholders",
      brand: "Bergman's",
      format: "roadside-48",
    });
    expect(good.score).toBeGreaterThan(bad.score);
    expect(good.score).toBeGreaterThanOrEqual(70);
    expect(bad.score).toBeLessThan(50);
  });

  it("keeps the score between 0 and 100", () => {
    const result = analyzeCreative(creative({ headline: "Free! Amazing! Incredible! Perfect!" }));
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("handles empty input without throwing", () => {
    const result = analyzeCreative({ headline: "" });
    expect(result.score).toBe(0);
    expect(result.findings[0].id).toBe("empty");
    expect(result.metrics.wordCount).toBe(0);
  });

  it("is deterministic", () => {
    const input = creative({ headline: "Same in, same out", callToAction: "Visit example.com" });
    expect(analyzeCreative(input)).toEqual(analyzeCreative(input));
  });

  it("grades in line with the score", () => {
    const result = analyzeCreative(creative({ headline: "Test" }));
    const bands: Record<string, [number, number]> = {
      A: [85, 100], B: [75, 84], C: [65, 74], D: [50, 64], E: [0, 49],
    };
    const [min, max] = bands[result.grade];
    expect(result.score).toBeGreaterThanOrEqual(min);
    expect(result.score).toBeLessThanOrEqual(max);
  });

  it("flags emotionally flat copy", () => {
    const result = analyzeCreative(creative({ headline: "Doors from six until eleven" }));
    expect(result.findings.some((f) => f.id === "flat")).toBe(true);
  });

  it("sorts findings with fixes first", () => {
    const result = analyzeCreative(
      creative({ headline: "A world class solutions provider", brand: "Acme" }),
    );
    const severities = result.findings.map((f) => f.severity);
    expect(severities.indexOf("fix")).toBeLessThanOrEqual(
      severities.includes("strength") ? severities.indexOf("strength") : severities.length,
    );
  });
});

describe("compareCreatives", () => {
  const strong = analyzeCreative({
    headline: "Wake up, Waterloo",
    callToAction: "Visit bergmans.co.uk",
    brand: "Bergman's",
    format: "roadside-48",
  });
  const weak = analyzeCreative({
    headline:
      "Bergman's provides innovative scalable beverage solutions for discerning London stakeholders",
    brand: "Bergman's",
    format: "roadside-48",
  });

  it("picks the stronger route", () => {
    expect(compareCreatives(strong, weak).winner).toBe("a");
    expect(compareCreatives(weak, strong).winner).toBe("b");
  });

  it("calls a near-identical pair a tie", () => {
    const comparison = compareCreatives(strong, strong);
    expect(comparison.winner).toBe("tie");
    expect(comparison.margin).toBe(0);
  });

  it("reports the biggest pillar gap first", () => {
    const [biggest, ...rest] = compareCreatives(strong, weak).pillarDeltas;
    expect(rest.every((p) => Math.abs(p.delta) <= Math.abs(biggest.delta))).toBe(true);
  });
});
