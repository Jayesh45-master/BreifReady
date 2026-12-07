import type { Category, ProjectType, ReviewItem } from "./types.js";

export interface Field {
  id: string;
  label: string;
  category: Category;
  covers: Category[];
  question: string;
  reason: string;
  /** Field only matters when this is true for the points found so far. */
  applies?: (live: ReviewItem[]) => boolean;
  /** Overrides the default "some point in `covers` exists" coverage test. */
  isCovered?: (live: ReviewItem[]) => boolean;
}

const text = (i: ReviewItem) => `${i.statement} ${i.quote ?? ""}`;
const ORDERING = /online order|order(?:ing)? online|e-?commerce|online (?:store|shop)|checkout|shopping cart/i;
const PAYMENT = /pay(?:ment|ments|ing)?|upi|razorpay|stripe|paypal|cash on delivery|cod|card/i;
const HAS_NUMBER = /\d|(?:one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)/i;

const BASE: Field[] = [
  { id: "deliverable", label: "What is to be built", category: "deliverable", covers: ["deliverable"],
    question: "In one or two lines, what exactly should be delivered?",
    reason: "The request does not clearly say what the final deliverable is." },
  { id: "pages", label: "Pages or screens", category: "pages", covers: ["pages"],
    question: "How many pages or screens do you need, and which ones?",
    reason: "The number and names of pages are not stated." },
  { id: "features", label: "Key features", category: "feature", covers: ["feature"],
    question: "Which features must it have (for example forms, payments, login, search)?",
    reason: "No specific features are stated." },
  { id: "content", label: "Who provides text and images", category: "content", covers: ["content"],
    question: "Who will write the text and supply images or logos, and by when?",
    reason: "It is not stated who provides the content and images." },
  { id: "design", label: "Design direction", category: "design", covers: ["design"],
    question: "Do you have brand colours, a logo or example sites you like?",
    reason: "No design direction is stated." },
  { id: "deadline", label: "Deadline", category: "deadline", covers: ["deadline"],
    question: "What is the exact deadline, and are there milestones before it?",
    reason: "No deadline is stated." },
  { id: "budget", label: "Budget", category: "budget", covers: ["budget"],
    question: "What budget range should I plan around?",
    reason: "No budget is stated." },
  { id: "hosting", label: "Domain and hosting", category: "hosting", covers: ["hosting"],
    question: "Do you already have a domain and hosting, and who will handle them?",
    reason: "Domain and hosting are not mentioned." },
  { id: "revisions", label: "Revisions and approval", category: "revisions", covers: ["revisions"],
    question: "How many rounds of changes are included, and who approves the final result?",
    reason: "Revisions and approval are not mentioned." },
  { id: "done", label: "Definition of done", category: "done", covers: ["done"],
    question: "How will we both know the work is finished and accepted?",
    reason: "There is no definition of done." },
  { id: "payments", label: "Payment and order handling", category: "feature", covers: [],
    question: "For online orders, how will customers pay, and how will orders reach you?",
    reason: "Online ordering is mentioned, but payment and order handling are not.",
    applies: (live) => live.some((i) => ORDERING.test(text(i))),
    isCovered: (live) => live.some((i) => PAYMENT.test(text(i))) },
  { id: "otherpages", label: "Other pages (for example About, Contact)", category: "pages", covers: [],
    question: "Besides the pages you named, which other pages do you need (for example About or Contact)?",
    reason: "Only some pages are named and no total number is stated.",
    applies: (live) => { const p = live.filter((i) => i.category === "pages"); return p.length > 0 && !p.some((i) => HAS_NUMBER.test(text(i))); },
    isCovered: () => false },
];

const EXTRA: Record<ProjectType, Field[]> = {
  website: [],
  app: [
    { id: "platform", label: "Platforms", category: "constraint", covers: ["constraint"],
      question: "Which platforms do you need (Android, iOS, web)?",
      reason: "The target platforms are not stated." },
  ],
  design: [
    { id: "formats", label: "File formats and sizes", category: "constraint", covers: ["constraint"],
      question: "Which file formats and sizes do you need?",
      reason: "Formats and sizes are not stated." },
  ],
  content: [
    { id: "length", label: "Length and format", category: "constraint", covers: ["constraint"],
      question: "How long should each piece be, and in what format (for example Word, Google Doc, video file)?",
      reason: "Length and format are not stated." },
  ],
  general: [],
};

export function checklistFor(type: ProjectType): Field[] {
  let base = BASE;
  if (type === "design") base = BASE.filter((f) => !["hosting", "pages", "otherpages"].includes(f.id));
  if (type === "content") base = BASE.filter((f) => !["hosting", "pages", "otherpages", "payments"].includes(f.id));
  return [...base, ...EXTRA[type]];
}
