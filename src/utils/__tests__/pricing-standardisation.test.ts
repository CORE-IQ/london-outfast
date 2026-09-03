import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { formatCurrency } from "@/utils/money";
import { countPrintRuns } from "@/utils/periods";
import { computeMedia, uniquePeriodsCount } from "@/lib/pricingMath";

describe("countPrintRuns", () => {
  it("returns 0 for empty", () => {
    expect(countPrintRuns([])).toBe(0);
  });
  it("returns 1 for single period", () => {
    expect(countPrintRuns([17])).toBe(1);
  });
  it("returns 1 for consecutive", () => {
    expect(countPrintRuns([17, 18, 19])).toBe(1);
  });
  it("returns 3 for split periods", () => {
    expect(countPrintRuns([17, 19, 21])).toBe(3);
  });
  it("handles unsorted", () => {
    expect(countPrintRuns([20, 18, 17, 19])).toBe(1);
  });
  it("ignores duplicates", () => {
    expect(countPrintRuns([17, 17, 18, 19, 19])).toBe(1);
  });
});

describe("formatCurrency", () => {
  it("formats GBP with 2dp", () => {
    expect(formatCurrency(8929.2)).toBe("£8,929.20");
  });
  it("formats zero correctly", () => {
    expect(formatCurrency(0)).toBe("£0.00");
  });
  it("supports EUR", () => {
    expect(formatCurrency(10, "EUR")).toMatch(/10\.00/);
  });
});

/**
 * These assert the shipped pricing function in src/lib/pricingMath.ts.
 * They previously re-implemented the 10%/3-period rule locally, which meant
 * the suite passed even if the real rule changed underneath it.
 */
describe("computeMedia volume discount", () => {
  const inputs = (periods: number[]) => ({ saleRate: 500, sites: 2, periods });

  it("applies 10% once 3 distinct periods are selected", () => {
    const r = computeMedia(inputs([1, 2, 3]));
    expect(r.before).toBe(3000);
    expect(r.qualifies).toBe(true);
    expect(r.discount).toBe(300);
    expect(r.after).toBe(2700);
  });

  it("applies no discount below 3 periods", () => {
    const r = computeMedia(inputs([1, 2]));
    expect(r.before).toBe(2000);
    expect(r.qualifies).toBe(false);
    expect(r.discount).toBe(0);
    expect(r.after).toBe(2000);
  });

  it("counts duplicate periods once when qualifying", () => {
    const r = computeMedia(inputs([1, 1, 2, 3]));
    expect(r.periodCount).toBe(3);
    expect(r.qualifies).toBe(true);
    expect(r.discount).toBe(300);
  });

  it("does not show a discount on a zero-value plan", () => {
    const r = computeMedia({ saleRate: 0, sites: 0, periods: [1, 2, 3] });
    expect(r.showDiscount).toBe(false);
    expect(r.discount).toBe(0);
  });

  it("treats numeric and string period ids as the same period", () => {
    expect(uniquePeriodsCount([1, "1", 2])).toBe(2);
  });
});

/**
 * The volume-discount threshold is stated to the customer in prose as well as
 * computed in code. If the rule in pricingMath ever moves, this fails so the
 * customer-facing copy gets updated with it.
 */
describe("UI copy stays in sync with the pricing rule", () => {
  it("pricingMath still implements 10% at 3+ periods", () => {
    const src = readFileSync("src/lib/pricingMath.ts", "utf8");
    expect(src).toMatch(/pCount >= 3/);
    expect(src).toMatch(/before \* 0\.10/);
  });
});
