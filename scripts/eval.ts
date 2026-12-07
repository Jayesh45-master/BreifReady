import "dotenv/config";
import fs from "node:fs";
import { runPipeline } from "../server/pipeline";
import { findQuote } from "../server/verify";
import type { Label, ReviewResponse } from "../shared/types";

interface Gold { quote: string; category: string; label: Label }
interface Req { id: string; category: string; synthetic?: boolean; split?: "dev" | "held-out"; text: string; gold?: Gold[]; goldMissing?: string[] }
interface Run { req: Req; res?: ReviewResponse; ms: number; error?: string }

const reqs: Req[] = JSON.parse(fs.readFileSync("data/test-requests.json", "utf8"));
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(0)}% (${n}/${d})` : "n/a");
const q = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && b.start < a.end;

function summarise(runs: Run[]) {
  const good = runs.filter((r) => r.res);
  const times = good.map((r) => r.ms);
  let fallback = 0, quotesTotal = 0, quotesBad = 0;
  let outputs = 0, matched = 0, goldTotal = 0, goldFound = 0, labelRight = 0, confirmedOut = 0, confirmedWrong = 0;
  let missingGold = 0, gmTotal = 0, gmFound = 0, gmFalse = 0, gmOut = 0;
  const PRED = ["confirmed", "unclear", "missed"] as const;
  const matrix: Record<string, Record<string, number>> = {
    confirmed: { confirmed: 0, unclear: 0, missed: 0 }, unclear: { confirmed: 0, unclear: 0, missed: 0 },
  };
  for (const { req, res } of good) {
    if (!res) continue;
    if (res.mode === "fallback") fallback++;
    for (const i of res.items.filter((x) => x.quote)) {
      quotesTotal++;
      if (!findQuote(res.original, i.quote as string)) quotesBad++;
    }
    if (req.goldMissing) {
      const got = new Set(res.items.filter((i) => i.label === "missing").map((i) => i.id.replace("missing-", "")));
      gmTotal += req.goldMissing.length;
      gmFound += req.goldMissing.filter((id) => got.has(id)).length;
      gmOut += got.size;
      gmFalse += [...got].filter((id) => !req.goldMissing!.includes(id)).length;
    }
    if (!req.gold) continue;
    const real = res.items.filter((i) => i.span && (i.label === "confirmed" || i.label === "unclear"));
    const goldSpans = req.gold.map((g) => ({ g, span: findQuote(res.original, g.quote) }));
    missingGold += goldSpans.filter((x) => !x.span).length;
    goldTotal += req.gold.length;
    for (const { g, span } of goldSpans) {
      const hit = span && real.find((i) => i.category === g.category && overlaps(i.span!, span));
      if (hit) { goldFound++; if (hit.label === g.label) labelRight++; }
      const pred = hit ? hit.label : "missed";
      if (g.label === "confirmed" || g.label === "unclear") matrix[g.label][PRED.includes(pred as never) ? pred : "unclear"]++;
    }
    outputs += real.length;
    for (const i of real) {
      const hit = goldSpans.find(({ g, span }) => span && g.category === i.category && overlaps(i.span!, span));
      if (hit) matched++;
      if (i.label === "confirmed") { confirmedOut++; if (!hit || hit.g.label !== "confirmed") confirmedWrong++; }
    }
  }
  return {
    requests: runs.length,
    successfulOutputRate: pct(good.length, runs.length),
    fallbackRuns: `${fallback}/${good.length}`,
    medianMs: q(times, 0.5), p95Ms: q(times, 0.95),
    fabricatedQuotesInOutput: pct(quotesBad, quotesTotal),
    withGold: {
      requestsWithGold: runs.filter((r) => r.req.gold).length, goldPoints: goldTotal,
      goldQuotesNotFoundInText: missingGold,
      precision: pct(matched, outputs), recall: pct(goldFound, goldTotal),
      labelAccuracyOnMatched: pct(labelRight, goldFound),
      unsupportedConfirmationRate: pct(confirmedWrong, confirmedOut),
      // rows = gold label, columns = what the system produced ("missed" = no matching point at all)
      confusionMatrix: matrix,
    },
    missingFields: {
      requestsWithGoldMissing: runs.filter((r) => r.req.goldMissing).length, goldMissingFields: gmTotal,
      detectionRate: pct(gmFound, gmTotal),
      extraMissingFlagged: `${gmFalse} of ${gmOut} Missing flags were not in the gold list`,
    },
  };
}

(async () => {
  const runs: Run[] = [];
  let rateLimitRetries = 0;
  for (const req of reqs) {
    const t0 = Date.now();
    try {
      // Groq's free tier rate-limits (HTTP 429). Pause and retry so the run measures the AI pipeline, not the limit.
      let res = await runPipeline(req.text);
      for (let k = 0; k < 4 && res.mode === "fallback" && /HTTP 429/.test(res.notice ?? "") && process.env.GROQ_API_KEY; k++) {
        rateLimitRetries++;
        await new Promise((r) => setTimeout(r, Number(process.env.EVAL_RETRY_WAIT_MS ?? 30000)));
        res = await runPipeline(req.text);
      }
      runs.push({ req, res, ms: Date.now() - t0 });
      await new Promise((r) => setTimeout(r, Number(process.env.EVAL_DELAY_MS ?? 0)));
    } catch (e) {
      runs.push({ req, ms: Date.now() - t0, error: e instanceof Error ? e.message : String(e) });
    }
  }

  console.table(runs.map(({ req, res, ms, error }) => res
    ? { id: req.id, split: req.split, category: req.category, mode: res.mode, ms,
        confirmed: res.items.filter((i) => i.label === "confirmed").length,
        unclear: res.items.filter((i) => i.label === "unclear").length,
        missing: res.items.filter((i) => i.label === "missing").length,
        unverified: res.items.filter((i) => i.label === "unverified").length }
    : { id: req.id, split: req.split, category: req.category, error }));

  const byCategory: Record<string, unknown> = {};
  for (const c of [...new Set(reqs.map((r) => r.category))]) byCategory[c] = summarise(runs.filter((r) => r.req.category === c));

  const summary = {
    rateLimitRetries,
    note: process.env.GROQ_API_KEY ? "AI key present: full pipeline" : "No AI key: these numbers are for the rules-only fallback, not the full system",
    dataset: `${reqs.length} requests, ${reqs.filter((r) => r.synthetic).length} synthetic. Dev set is used for tuning; report the held-out numbers.`,
    heldOut: summarise(runs.filter((r) => r.req.split === "held-out")),
    dev: summarise(runs.filter((r) => r.req.split === "dev")),
    all: summarise(runs),
  };
  console.log(JSON.stringify(summary, null, 2));
  fs.writeFileSync("eval-results.json", JSON.stringify({ summary, byCategory }, null, 2));
})();
