import type { Category, Question, ReviewItem } from "./types.js";
import { checklistFor } from "./checklist.js";
import type { ProjectType } from "./types.js";

const WEIGHT: Record<Category, number> = {
  deadline: 3, pages: 3, deliverable: 3, feature: 3, content: 3,
  design: 2, budget: 2, hosting: 2, revisions: 2, done: 2, responsibility: 2, constraint: 2, other: 1,
};

const TEMPLATE: Partial<Record<Category, (q: string) => string>> = {
  deadline: (q) => `You wrote ${q}. What exact date should this be delivered by?`,
  design: (q) => `You wrote ${q}. Can you share two examples you like?`,
  budget: (q) => `You mentioned ${q}. What range should I plan around?`,
  pages: (q) => `You wrote ${q}. How many pages do you need, and which ones?`,
  content: (q) => `You wrote ${q}. Who will provide it, and by when?`,
  feature: (q) => `You wrote ${q}. Can you describe exactly what it should do?`,
  responsibility: (q) => `You wrote ${q}. Exactly when will you send it, and about how much?`,
  deliverable: (q) => `You wrote ${q}. What exactly should be delivered?`,
};
const DEFAULT = (q: string) => `You wrote ${q}. Can you explain what you mean in more detail?`;

const join = (quotes: string[]) => quotes.map((q) => `"${q}"`).join(" and ");

interface Draft { text: string; score: number; itemId: string; category: Category }

export function buildQuestions(items: ReviewItem[], type: ProjectType): Question[] {
  const drafts: Draft[] = [];

  // conflicts first: one question per conflicting category
  const conflictCats = new Set<Category>();
  for (const cat of new Set(items.filter((i) => i.conflict).map((i) => i.category))) {
    const group = items.filter((i) => i.conflict && i.category === cat && i.quote);
    const quotes = [...new Set(group.map((g) => g.quote as string))].slice(0, 3);
    if (!quotes.length) continue;
    conflictCats.add(cat);
    drafts.push({
      text: `You gave different details: ${join(quotes)}. Which one is correct?`,
      score: WEIGHT[cat] + 1, itemId: group[0].id, category: cat,
    });
  }

  // unclear items, grouped by category
  const unclear = items.filter((i) => i.label === "unclear" && !i.conflict && i.quote);
  for (const cat of new Set(unclear.map((i) => i.category))) {
    if (conflictCats.has(cat)) continue;
    const group = unclear.filter((i) => i.category === cat);
    const quotes = [...new Set(group.map((g) => g.quote as string))].slice(0, 3);
    const make = TEMPLATE[cat] ?? DEFAULT;
    drafts.push({
      text: make(join(quotes)),
      score: WEIGHT[cat] + (group.some((g) => g.vague) ? 1 : 0),
      itemId: group[0].id, category: cat,
    });
  }

  // missing checklist fields
  const fields = checklistFor(type);
  for (const item of items.filter((i) => i.label === "missing")) {
    const field = fields.find((f) => `missing-${f.id}` === item.id);
    if (!field) continue;
    drafts.push({ text: field.question, score: WEIGHT[field.category], itemId: item.id, category: field.category });
  }

  drafts.sort((a, b) => b.score - a.score);
  return drafts.map((d, i) => ({
    id: `q${i + 1}`,
    text: d.text,
    priority: d.score >= 4 ? 1 : d.score === 3 ? 2 : 3,
    askFirst: i < 3,
    itemId: d.itemId,
    category: d.category,
  }));
}
