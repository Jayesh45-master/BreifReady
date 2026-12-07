import { describe, expect, it } from "vitest";
import { detectProjectType, ruleItems } from "../server/rules";
import { finalize } from "../shared/finalize";

const find = (t: string, cat: string, label?: string) =>
  ruleItems(t).filter((i) => i.category === cat && (!label || i.label === label));

describe("vague terms", () => {
  it("flags modern, simple and quickly", () => {
    const t = "Build a modern website quickly. Keep the design simple.";
    expect(find(t, "design", "unclear").map((i) => i.quote)).toEqual(expect.arrayContaining(["modern", "simple"]));
    expect(find(t, "deadline", "unclear").map((i) => i.quote)).toContain("quickly");
  });
  it("flags a flexible budget as a whole phrase", () => {
    expect(find("Budget is flexible.", "budget", "unclear")[0].quote).toBe("Budget is flexible");
  });
  it("flags Hinglish timing", () => {
    expect(find("Mujhe ek website chahiye jaldi", "deadline", "unclear")).toHaveLength(1);
  });
});

describe("dates, sizes and amounts", () => {
  it("confirms an explicit calendar date", () => {
    expect(find("Need it by 15 January 2027", "deadline", "confirmed")[0].quote).toMatch(/15 January 2027/);
  });
  it("confirms a time frame with a cue word", () => {
    expect(find("Please finish within 2 weeks", "deadline", "confirmed")[0].quote).toBe("within 2 weeks");
  });
  it("marks festival and relative dates as unclear", () => {
    expect(find("Need it before Diwali", "deadline", "unclear")).toHaveLength(1);
    expect(find("Send it by Friday", "deadline", "unclear")).toHaveLength(1);
  });
  it("confirms an explicit page count and a budget amount", () => {
    expect(find("a 5 page site", "pages", "confirmed")).toHaveLength(1);
    expect(find("Budget is ₹20,000", "budget", "confirmed")[0].quote).toBe("₹20,000");
  });
  it("captures a client responsibility about photos", () => {
    expect(find("I'll send the photos later.", "content", "confirmed")).toHaveLength(1);
  });
});

describe("project type", () => {
  it("detects website, app, design", () => {
    expect(detectProjectType("I need a landing page")).toBe("website");
    expect(detectProjectType("an Android app for my shop")).toBe("app");
    expect(detectProjectType("a logo and a poster")).toBe("design");
    expect(detectProjectType("help me with something")).toBe("general");
  });
});

describe("checklist extras and content type", () => {
  it("detects the content project type", () => {
    expect(detectProjectType("I need 4 blog articles and some social media posts")).toBe("content");
    expect(detectProjectType("a website with a blog")).toBe("website");
  });
  it("flags a bare 'later' next to photos as an unclear responsibility", () => {
    const t = "I'll send the photos later.";
    expect(find(t, "responsibility", "unclear").map((i) => i.quote)).toContain("later");
  });
});

describe("conditional Missing fields", () => {
  const base = { source: "ai" as const, reason: null };
  const mk = (id: string, category: any, statement: string, quote: string) =>
    ({ id, category, label: "confirmed" as const, statement, quote, span: null, ...base });
  it("marks payment handling Missing when online ordering has no payment detail", () => {
    const res = finalize([mk("a1", "feature", "Online ordering", "online ordering")], "website");
    expect(res.items.some((i) => i.id === "missing-payments")).toBe(true);
    expect(res.questions.some((q) => /how will customers pay/i.test(q.text))).toBe(true);
  });
  it("does not ask about payments when they are covered or when there is no ordering", () => {
    const covered = finalize([mk("a1", "feature", "Online ordering", "online ordering"), mk("a2", "feature", "Pay by UPI", "pay by UPI")], "website");
    expect(covered.items.some((i) => i.id === "missing-payments")).toBe(false);
    expect(finalize([], "website").items.some((i) => i.id === "missing-payments")).toBe(false);
  });
  it("marks other pages Missing when pages are named but not counted", () => {
    const named = finalize([mk("a1", "pages", "A menu page", "a menu page")], "website");
    expect(named.items.some((i) => i.id === "missing-otherpages")).toBe(true);
    const counted = finalize([mk("a1", "pages", "5 pages", "5 page website")], "website");
    expect(counted.items.some((i) => i.id === "missing-otherpages")).toBe(false);
  });
  it("uses a length and format field for content work", () => {
    expect(finalize([], "content").items.some((i) => i.id === "missing-length")).toBe(true);
  });
  it("accepts a user point confirmed with a typed source and puts it in the brief", () => {
    const user = { ...mk("u1", "budget", "Budget is around 20k", ""), quote: null, source: "user" as const, reason: "Source: client confirmed on call", note: "client confirmed on call" };
    const res = finalize([user], "website");
    expect(res.items.some((i) => i.id === "missing-budget")).toBe(false);
    expect(JSON.stringify(res.brief)).toContain("client confirmed on call");
  });
});
