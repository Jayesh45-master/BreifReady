import { describe, expect, it } from "vitest";
import { checkHedge, checkNegation, checkNumbers, findQuote, verifyItem } from "../server/verify";
import type { ReviewItem } from "../shared/types";

const base = (o: Partial<ReviewItem>): ReviewItem => ({
  id: "a1", category: "pages", label: "confirmed", statement: "x", quote: "x", span: null, reason: null, source: "ai", ...o,
});

describe("findQuote", () => {
  const text = "Hi, I need a  modern website\nfor my bakery. It’s urgent.";
  it("finds an exact quote and returns offsets into the original", () => {
    const s = findQuote(text, "modern website for my bakery");
    expect(s).not.toBeNull();
    expect(text.slice(s!.start, s!.end).replace(/\s+/g, " ")).toBe("modern website for my bakery");
  });
  it("ignores case, extra spaces and curly quotes", () => {
    expect(findQuote(text, "IT'S URGENT")).not.toBeNull();
  });
  it("rejects a quote that is not in the text", () => {
    expect(findQuote(text, "an online shop with payments")).toBeNull();
  });
  it("rejects very short quotes", () => {
    expect(findQuote(text, "a")).toBeNull();
  });
});

describe("guards", () => {
  it("flags a hedge in the same sentence", () => {
    const t = "Maybe a menu page. Also a contact form.";
    const span = { start: 6, end: 17 };
    expect(checkHedge(t, span)).toMatch(/maybe/i);
    expect(checkHedge(t, { start: 24, end: 38 })).toBeNull();
  });
  it("flags numbers in the statement that are not in the quote", () => {
    expect(checkNumbers("Website will have 2 pages", "a menu page")).toMatch(/"2"/);
    expect(checkNumbers("2 pages", "two pages")).toBeNull();
  });
  it("flags missing negation", () => {
    expect(checkNegation("Login required", "no login required")).toMatch(/no/);
    expect(checkNegation("No login required", "no login required")).toBeNull();
  });
});

describe("verifyItem", () => {
  const original = "I want 5 pages. Maybe an online shop. We will send photos later.";
  it("marks a made-up quote as unverified", () => {
    const r = verifyItem(original, base({ quote: "a payment gateway" }));
    expect(r.label).toBe("unverified");
    expect(r.span).toBeNull();
  });
  it("keeps a good confirmed point confirmed and stores the original casing", () => {
    const r = verifyItem(original, base({ quote: "5 PAGES", statement: "5 pages" }));
    expect(r.label).toBe("confirmed");
    expect(r.quote).toBe("5 pages");
    expect(r.span).toEqual({ start: 7, end: 14 });
  });
  it("downgrades a hedged point", () => {
    const r = verifyItem(original, base({ category: "feature", quote: "an online shop", statement: "Online shop" }));
    expect(r.label).toBe("unclear");
  });
  it("downgrades a point whose statement adds a number", () => {
    const r = verifyItem(original, base({ quote: "5 pages", statement: "8 pages" }));
    expect(r.label).toBe("unclear");
  });
  it("never upgrades an unclear point", () => {
    const r = verifyItem(original, base({ quote: "5 pages", statement: "5 pages", label: "unclear" }));
    expect(r.label).toBe("unclear");
    expect(r.reason).toBeTruthy();
  });
});
