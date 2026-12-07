import type { Category, ProjectType, ReviewItem, Span } from "../shared/types.js";

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)";
const DAY = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)";

interface Hit { span: Span; category: Category; label: "confirmed" | "unclear"; statement: (q: string) => string; reason: string | null; vague: boolean }

interface Vague { re: RegExp; category: Category | ((m: string, sentence: string) => Category); reason: string; statement: (q: string) => string }

const VAGUE: Vague[] = [
  { re: /\b(?:modern|clean|simple|sleek|professional|user[- ]friendly|attractive|beautiful|nicely|good[- ]looking|catchy|premium|minimal(?:ist)?|stylish|elegant|achha sa|accha sa|simple sa)\b/gi,
    category: "design", reason: "Subjective. There is no way to tell what the client pictures.",
    statement: (q) => `Design style is described only as "${q}"` },
  { re: /\b(?:asap|a\.s\.a\.p|as soon as possible|quickly|quick|soon|urgent(?:ly)?|fast|immediately|right away|at the earliest|jaldi(?: se)?)\b/gi,
    category: "deadline", reason: "No date or duration is given.",
    statement: (q) => `Timing is described only as "${q}"` },
  { re: /budget[^.!?\n]{0,25}?\b(?:flexible|negotiable|open|reasonable|low|tight|limited)\b|\b(?:flexible|affordable|cheap|low[- ]cost|reasonable|tight|limited)\b[^.!?\n]{0,12}?budget|\b(?:affordable|cheap|low[- ]cost)\b/gi,
    category: "budget", reason: "No amount or range is given.",
    statement: (q) => `Budget is described only as "${q}"` },
  { re: /\b(?:etc\.?|and so on|and more|and stuff|something like|stuff like|any other)\b/gi,
    category: "other", reason: "Open-ended wording: the scope is not defined.",
    statement: (q) => `Wording "${q}" leaves the scope open` },
  { re: /\b(?:a few|few|some|several|many|a couple of)\s+(?:pages?|screens?|sections?|features?|products?|items?)\b/gi,
    category: (m) => (/feature/i.test(m) ? "feature" : /page|screen|section/i.test(m) ? "pages" : "other"),
    reason: "No exact number is given.",
    statement: (q) => `Quantity is described only as "${q}"` },
  { re: /\b(?:later|sometime|someday|eventually|baad mein|baad me)\b/gi,
    category: (_m, sentence) => (/photo|image|picture|logo|text|content|copy|video|material|files?/i.test(sentence) ? "responsibility" : "other"),
    reason: "No date or time is given.",
    statement: (q) => `Timing "${q}" has no date` },
];

function sentenceOf(text: string, start: number, len: number): string {
  let s = start;
  while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--;
  let e = start + len;
  while (e < text.length && !/[.!?\n]/.test(text[e])) e++;
  return text.slice(s, e);
}

function collect(text: string, re: RegExp): { m: string; start: number }[] {
  const out: { m: string; start: number }[] = [];
  const r = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  let x: RegExpExecArray | null;
  while ((x = r.exec(text))) {
    if (x[0].length === 0) { r.lastIndex++; continue; }
    out.push({ m: x[0], start: x.index });
  }
  return out;
}

export function detectProjectType(text: string): ProjectType {
  const t = text.toLowerCase();
  if (/\b(?:mobile app|android|ios|iphone app|application for|web app|\bapp\b)/.test(t)) return "app";
  if (/\b(?:logo|poster|banner|flyer|brochure|branding|brand identity|graphic|illustration|packaging)\b/.test(t)) return "design";
  const siteWords = /\b(?:website|web site|landing page|web page|webpage|portfolio site|online store|e-?commerce|wordpress|shopify)\b/;
  if (!siteWords.test(t) && /\b(?:copywriting|content writing|blog posts?|articles?|social media|newsletter|video editing|reels?|captions|voice ?over|script ?writing)\b/.test(t)) return "content";
  if (siteWords.test(t) || /\bblog\b/.test(t)) return "website";
  return "general";
}

export function ruleItems(text: string): ReviewItem[] {
  const hits: Hit[] = [];

  for (const v of VAGUE) {
    for (const { m, start } of collect(text, v.re)) {
      const cat = typeof v.category === "function" ? v.category(m, sentenceOf(text, start, m.length)) : v.category;
      hits.push({ span: { start, end: start + m.length }, category: cat, label: "unclear", statement: v.statement, reason: v.reason, vague: true });
    }
  }

  const dateRes: { re: RegExp; label: "confirmed" | "unclear"; statement: (q: string) => string; reason: string | null }[] = [
    { re: new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?)\\b(?:,?\\s*\\d{4})?`, "gi"),
      label: "confirmed", statement: (q) => `Deadline: ${q}`, reason: null },
    { re: /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g,
      label: "confirmed", statement: (q) => `Deadline: ${q}`, reason: null },
    { re: new RegExp(`\\b(?:within|in|under|inside|ready in|done in|deadline of)\\s+${NUM}\\s+(?:business\\s+|working\\s+)?(?:day|week|month)s?\\b`, "gi"),
      label: "confirmed", statement: (q) => `Time frame: ${q}`, reason: null },
    { re: new RegExp(`\\b(?:(?:by|before|until|on)\\s+)?(?:this|next|coming)\\s+(?:week|month|${DAY}|weekend)\\b|\\b(?:by|before|until|on)\\s+(?:${DAY}|tomorrow|tonight|end of (?:the\\s+)?(?:week|month|year)|eod|eow)\\b`, "gi"),
      label: "unclear", statement: (q) => `Timing is a relative date: ${q}`, reason: "Relative date with no calendar date." },
    { re: /\b(?:before|by|around|after|during|for|till|until)\s+(?:the\s+)?(?:diwali|deepavali|eid|christmas|new year|holi|raksha bandhan|ganesh chaturthi|navratri|dussehra|summer|winter|monsoon|exams?|festival|season)\b/gi,
      label: "unclear", statement: (q) => `Timing is tied to an event: ${q}`, reason: "Not a fixed date. It depends on the year and on what the client means." },
  ];
  for (const d of dateRes) {
    for (const { m, start } of collect(text, d.re)) {
      hits.push({ span: { start, end: start + m.length }, category: "deadline", label: d.label, statement: d.statement, reason: d.reason, vague: d.label === "unclear" });
    }
  }

  for (const { m, start } of collect(text, new RegExp(`\\b${NUM}[- ]pages?\\b`, "gi"))) {
    hits.push({ span: { start, end: start + m.length }, category: "pages", label: "confirmed", statement: (q) => `Size: ${q}`, reason: null, vague: false });
  }
  for (const { m, start } of collect(text, /(?:₹|rs\.?\s?|inr\s?|\$|usd\s?)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakh|lakhs|crore))?|\b\d[\d,]*\s?(?:rupees|inr|usd|dollars)\b/gi)) {
    hits.push({ span: { start, end: start + m.length }, category: "budget", label: "confirmed", statement: (q) => `Budget: ${q}`, reason: null, vague: false });
  }
  for (const { m, start } of collect(text, /\b(?:i['’]?ll|i will|we['’]?ll|we will)\s+(?:send|provide|share|give|supply|write)\b[^.!?\n]*/gi)) {
    const cat: Category = /photo|image|picture|logo|text|content|copy|video|material/i.test(m) ? "content" : "responsibility";
    hits.push({ span: { start, end: start + m.length }, category: cat, label: "confirmed", statement: (q) => `Client says: ${q}`, reason: null, vague: false });
  }

  // drop overlaps of the same category + same kind, keep earliest/longest
  hits.sort((a, b) => a.span.start - b.span.start || b.span.end - a.span.end);
  const kept: Hit[] = [];
  for (const h of hits) {
    const clash = kept.some((k) => k.category === h.category && k.span.start < h.span.end && h.span.start < k.span.end);
    if (!clash) kept.push(h);
  }
  return kept.map((h, i) => {
    const quote = text.slice(h.span.start, h.span.end).trim();
    return {
      id: `r${i + 1}`, category: h.category, label: h.label, statement: h.statement(quote), quote,
      span: h.span, reason: h.reason, source: "rule" as const, vague: h.vague,
    };
  });
}
