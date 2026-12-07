import { checklistFor } from "./checklist.js";
import { buildBrief, buildChecklist } from "./brief.js";
import { buildQuestions } from "./questions.js";
import type { Label, ProjectType, ReviewItem, ReviewResult } from "./types.js";

const RANK: Record<Label, number> = { confirmed: 0, unclear: 1, missing: 2, unverified: 3 };

/**
 * Takes the verified points, (re)computes the Missing checklist items, then builds
 * the questions, brief and checklist. Used by the server and again in the browser
 * after the user edits a point, so both always agree.
 */
export function finalize(items: ReviewItem[], type: ProjectType, dismissed: string[] = []): ReviewResult {
  const kept = items.filter((i) => i.source !== "checklist");
  const missing: ReviewItem[] = [];
  const live = kept.filter((i) => i.label === "confirmed" || i.label === "unclear");
  for (const f of checklistFor(type)) {
    if (dismissed.includes(f.id)) continue;
    if (f.applies && !f.applies(live)) continue;
    const covered = f.isCovered ? f.isCovered(live) : live.some((i) => f.covers.includes(i.category));
    if (!covered) {
      missing.push({
        id: `missing-${f.id}`, category: f.category, label: "missing", statement: f.label,
        quote: null, span: null, reason: f.reason, source: "checklist",
      });
    }
  }
  const all = [...kept, ...missing].sort(
    (a, b) => RANK[a.label] - RANK[b.label] || (a.span?.start ?? 1e9) - (b.span?.start ?? 1e9) || a.id.localeCompare(b.id),
  );
  return {
    items: all,
    questions: buildQuestions(all, type),
    brief: buildBrief(all),
    checklist: buildChecklist(all),
  };
}
