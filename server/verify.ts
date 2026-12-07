import type { ReviewItem, Span } from "../shared/types.js";

export function normalise(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (c === "’" || c === "‘") c = "'";
    else if (c === "“" || c === "”") c = '"';
    let m = c.toLowerCase();
    if (m.length !== 1) m = c;
    if (/\s/.test(m)) {
      if (norm.length === 0 || norm[norm.length - 1] === " ") continue;
      norm += " "; map.push(i);
    } else { norm += m; map.push(i); }
  }
  while (norm.endsWith(" ")) { norm = norm.slice(0, -1); map.pop(); }
  return { norm, map };
}

/** Exact (case, spacing and quote-mark insensitive) search of the quote in the original. */
export function findQuote(original: string, quote: string): Span | null {
  const { norm, map } = normalise(original);
  let q = normalise(quote).norm.replace(/^["']+|["']+$/g, "").trim();
  if (q.length < 3) return null;
  const idx = norm.indexOf(q);
  if (idx === -1) return null;
  return { start: map[idx], end: map[idx + q.length - 1] + 1 };
}

export function sentenceAround(text: string, span: Span): string {
  let s = span.start;
  while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--;
  let e = span.end;
  while (e < text.length && !/[.!?\n]/.test(text[e])) e++;
  return text.slice(s, e);
}

const HEDGE = /\b(?:maybe|perhaps|probably|possibly|might|could be|if possible|if you can|something like|kind of|sort of|i think|not sure|roughly|approximately|tbd|to be decided|not decided|let'?s see|we'?ll see|if budget allows|depends)\b/i;

export function checkHedge(original: string, span: Span): string | null {
  const m = HEDGE.exec(sentenceAround(original, span));
  return m ? `The sentence is hedged ("${m[0]}"), so it is not a firm requirement.` : null;
}

const WORDNUM: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8",
  nine: "9", ten: "10", eleven: "11", twelve: "12", fifteen: "15", twenty: "20",
};
const TOKEN = /\d+(?:[.,]\d+)?|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*day\b/gi;

export function numberTokens(s: string): string[] {
  return (s.match(TOKEN) ?? []).map((t) => {
    const l = t.toLowerCase().replace(/,/g, "");
    if (WORDNUM[l]) return WORDNUM[l];
    if (/^[a-z]{3}/.test(l) && !/^\d/.test(l)) return l.slice(0, 3);
    return l;
  });
}

export function checkNumbers(statement: string, quote: string): string | null {
  const inQuote = new Set(numberTokens(quote));
  const bad = numberTokens(statement).find((t) => !inQuote.has(t));
  return bad ? `The point mentions "${bad}", but the client's words do not.` : null;
}

const NEG = /\b(?:not|don'?t|do not|doesn'?t|won'?t|no|without|never|except|unless|only if|instead of|rather than)\b/i;
export function checkNegation(statement: string, quote: string): string | null {
  const m = NEG.exec(quote.replace(/’/g, "'"));
  if (m && !NEG.test(statement.replace(/’/g, "'"))) {
    return `The client's words contain "${m[0]}", but the point does not reflect it.`;
  }
  return null;
}

/** Verifies one point against the original request. It can only downgrade, never upgrade. */
export function verifyItem(original: string, item: ReviewItem): ReviewItem {
  if (item.source === "checklist" || item.source === "user") return item;
  const found = item.quote ? findQuote(original, item.quote) : null;
  if (!found) {
    const claimed = item.quote ? ` The AI claimed the client wrote "${item.quote.slice(0, 80)}".` : "";
    return { ...item, label: "unverified", quote: null, span: null, reason: `That phrase is not in the request, so this suggestion is kept out of the brief.${claimed}` };
  }
  let next: ReviewItem = { ...item, span: found, quote: original.slice(found.start, found.end).trim() };
  const problem = checkHedge(original, found) ?? checkNumbers(next.statement, next.quote as string) ?? checkNegation(next.statement, next.quote as string);
  if (problem && next.label === "confirmed") next = { ...next, label: "unclear", reason: problem };
  if (next.label === "unclear" && !next.reason) next = { ...next, reason: "The wording is not precise enough to build from." };
  return next;
}
