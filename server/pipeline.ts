import { finalize } from "../shared/finalize.js";
import { MAX_CHARS, type ReviewItem, type ReviewResponse } from "../shared/types.js";
import { markConflicts, mergePoints } from "./consolidate.js";
import { AiUnavailable, entail, extract, type RawAiItem, type Verdict } from "./groq.js";
import { detectProjectType, ruleItems } from "./rules.js";
import { verifyItem } from "./verify.js";

export interface Deps {
  extract?: (text: string) => Promise<RawAiItem[]>;
  entail?: (pairs: { id: string; quote: string; statement: string }[]) => Promise<Record<string, Verdict>>;
}

export function cleanInput(raw: string): string {
  return raw.replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim();
}

async function semanticCheck(items: ReviewItem[], deps: Deps): Promise<ReviewItem[]> {
  const targets = items.filter((i) => i.label === "confirmed" && i.quote);
  if (!targets.length) return items;
  if (process.env.ENTAILMENT === "off" && !deps.entail) return items;
  let verdicts: Record<string, Verdict> | null = null;
  try {
    verdicts = await (deps.entail ?? entail)(targets.map((t) => ({ id: t.id, quote: t.quote as string, statement: t.statement })));
  } catch {
    verdicts = null;
  }
  return items.map((i) => {
    if (!targets.includes(i)) return i;
    if (!verdicts) return { ...i, label: "unclear", reason: "The meaning check was unavailable, so this is not treated as confirmed." };
    const v = verdicts[i.id];
    if (v === "SUPPORTED") return i;
    const reason = v === "NOT_SUPPORTED" ? "The client's words do not support this point."
      : v === "PARTLY" ? "The client's words only partly support this point."
      : "The meaning check gave no verdict for this point.";
    return { ...i, label: "unclear", reason };
  });
}

export async function runPipeline(rawText: string, deps: Deps = {}): Promise<ReviewResponse> {
  const original = cleanInput(rawText);
  if (!original) throw new Error("The request is empty.");
  if (original.length > MAX_CHARS) throw new Error(`The request is longer than ${MAX_CHARS} characters.`);

  const projectType = detectProjectType(original);
  const rules = ruleItems(original).map((i) => verifyItem(original, i));

  let mode: "full" | "fallback" = "full";
  let notice: string | undefined;
  let ai: ReviewItem[] = [];

  try {
    const raw = await (deps.extract ?? extract)(original);
    ai = raw.map((r, i): ReviewItem => ({
      id: `a${i + 1}`, category: r.category, label: r.label, statement: r.statement.trim(),
      quote: r.quote.trim(), span: null, reason: r.reason?.trim() || null, source: "ai",
    })).map((i) => verifyItem(original, i));
    ai = await semanticCheck(ai, deps);
  } catch (e) {
    mode = "fallback";
    ai = [];
    notice = "The AI step was unavailable, so this is the reduced, rules-only review. It shows only points found by fixed rules, and it can miss things."
      + (e instanceof AiUnavailable && e.message ? ` (${e.message})` : "");
  }

  const merged = markConflicts(mergePoints(ai, rules));
  const result = finalize(merged, projectType);
  return { original, projectType, mode, notice, ...result };
}
