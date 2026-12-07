import type { BriefSection, Category, ChecklistEntry, ReviewItem } from "./types.js";

const SECTIONS: { title: string; cats: Category[]; always: boolean }[] = [
  { title: "Deliverable", cats: ["deliverable"], always: true },
  { title: "Pages or screens", cats: ["pages"], always: true },
  { title: "Features", cats: ["feature"], always: true },
  { title: "Content and client responsibilities", cats: ["content", "responsibility"], always: true },
  { title: "Design direction", cats: ["design"], always: true },
  { title: "Deadline", cats: ["deadline"], always: true },
  { title: "Budget", cats: ["budget"], always: true },
  { title: "Domain and hosting", cats: ["hosting"], always: true },
  { title: "Revisions and approval", cats: ["revisions"], always: true },
  { title: "Definition of done", cats: ["done"], always: true },
  { title: "Other constraints", cats: ["constraint", "other"], always: false },
];

export const TBC = "To be confirmed";

function line(i: ReviewItem): string {
  if (i.quote) return i.statement.includes(i.quote) ? i.statement : `${i.statement} (client wrote: "${i.quote}")`;
  return `${i.statement}${i.reason ? ` (${i.reason})` : ""}`;
}

/** Built ONLY from Confirmed items. Everything else reads "To be confirmed". */
export function buildBrief(items: ReviewItem[]): { sections: BriefSection[] } {
  const confirmed = items.filter((i) => i.label === "confirmed");
  const sections: BriefSection[] = [];
  for (const s of SECTIONS) {
    const lines = confirmed.filter((i) => s.cats.includes(i.category)).map(line);
    if (!lines.length && !s.always) continue;
    sections.push({ title: s.title, lines: lines.length ? lines : [TBC] });
  }
  return { sections };
}

export function buildChecklist(items: ReviewItem[]): ChecklistEntry[] {
  return items
    .filter((i) => i.label === "confirmed" && ["deliverable", "pages", "feature", "content"].includes(i.category))
    .map((i) => ({
      text: i.category === "content" ? `Client supplies: ${i.statement}` : i.statement,
      done: false,
    }));
}

export function briefToMarkdown(b: { sections: BriefSection[] }): string {
  return b.sections.map((s) => `## ${s.title}\n${s.lines.map((l) => `- ${l}`).join("\n")}`).join("\n\n");
}

export function mdToPlain(md: string): string {
  return md.replace(/^## /gm, "").replace(/^- /gm, "• ");
}
