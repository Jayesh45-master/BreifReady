export const CATEGORIES = [
  "deliverable", "pages", "feature", "content", "design", "deadline",
  "budget", "hosting", "revisions", "done", "responsibility", "constraint", "other",
] as const;
export type Category = (typeof CATEGORIES)[number];
export type Label = "confirmed" | "unclear" | "missing" | "unverified";
export type ProjectType = "website" | "app" | "design" | "content" | "general";
export type Source = "rule" | "ai" | "checklist" | "user";

export interface Span { start: number; end: number }

export interface ReviewItem {
  id: string;
  category: Category;
  label: Label;
  statement: string;
  quote: string | null;
  span: Span | null;
  reason: string | null;
  source: Source;
  edited?: boolean;
  vague?: boolean;
  conflict?: boolean;
  /** Where a user-confirmed point came from, e.g. "client confirmed on call". */
  note?: string;
}

export interface Question {
  id: string;
  text: string;
  priority: 1 | 2 | 3;
  askFirst: boolean;
  itemId: string;
  category: Category;
}

export interface BriefSection { title: string; lines: string[] }
export interface ChecklistEntry { text: string; done: boolean }

export interface ReviewResult {
  items: ReviewItem[];
  questions: Question[];
  brief: { sections: BriefSection[] };
  checklist: ChecklistEntry[];
}

export interface ReviewResponse extends ReviewResult {
  original: string;
  projectType: ProjectType;
  mode: "full" | "fallback";
  notice?: string;
}

export const MAX_CHARS = 4000;
