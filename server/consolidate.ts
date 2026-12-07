import type { ReviewItem, Span } from "../shared/types.js";
import { numberTokens } from "./verify.js";

function overlap(a: Span, b: Span): number {
  const o = Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
  return o / Math.max(1, Math.min(a.end - a.start, b.end - b.start));
}

function jaccard(a: string, b: string): number {
  const ta = new Set(a.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const tb = new Set(b.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  ta.forEach((t) => { if (tb.has(t)) inter++; });
  return inter / (ta.size + tb.size - inter);
}

/**
 * Merges AI points and rule points. Duplicates are dropped. When a rule says a phrase is
 * vague but the AI called the same phrase Confirmed, the point is downgraded to Unclear.
 */
export function mergePoints(ai: ReviewItem[], rules: ReviewItem[]): ReviewItem[] {
  const out: ReviewItem[] = [];
  for (const it of ai) {
    if (it.label === "unverified") { out.push(it); continue; }
    const dup = out.find(
      (o) => o.label !== "unverified" && o.category === it.category &&
        ((o.quote && o.quote === it.quote) || jaccard(o.statement, it.statement) >= 0.7),
    );
    if (!dup) out.push(it);
  }
  for (const r of rules) {
    const idx = out.findIndex(
      (o) => o.label !== "unverified" && o.category === r.category && o.span && r.span && overlap(o.span, r.span) >= 0.5,
    );
    if (idx === -1) { out.push(r); continue; }
    const o = out[idx];
    if (r.label === "unclear" && o.label === "confirmed") {
      out[idx] = { ...o, label: "unclear", reason: r.reason, vague: true };
    } else if (r.vague && !o.vague) {
      out[idx] = { ...o, vague: true };
    }
  }
  return out;
}

const isMonthToken = (t: string) => /^[a-z]{3}$/.test(t);

/** Two different numbers or dates for the same thing become Unclear, with both quotes. */
export function markConflicts(items: ReviewItem[]): ReviewItem[] {
  const out = items.map((i) => ({ ...i }));
  for (const cat of ["pages", "budget", "deadline"] as const) {
    const group = out.filter((i) => i.category === cat && (i.label === "confirmed" || i.label === "unclear") && i.quote);
    for (let a = 0; a < group.length; a++) {
      for (let b = a + 1; b < group.length; b++) {
        const A = group[a], B = group[b];
        const ta = numberTokens(A.quote as string), tb = numberTokens(B.quote as string);
        if (!ta.length || !tb.length || A.quote === B.quote) continue;
        if (cat === "deadline" && !(ta.some(isMonthToken) && tb.some(isMonthToken))) continue;
        if (ta.some((t) => tb.includes(t))) continue;
        for (const [x, y] of [[A, B], [B, A]]) {
          x.label = "unclear"; x.conflict = true; x.reason = `Conflicts with "${y.quote}".`;
        }
      }
    }
  }
  return out;
}
