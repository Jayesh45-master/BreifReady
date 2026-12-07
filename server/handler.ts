import { z } from "zod";
import { MAX_CHARS } from "../shared/types.js";
import { runPipeline } from "./pipeline.js";

const hits = new Map<string, number[]>();
const LIMIT = 20;
const WINDOW_MS = 60_000;

/** Simple per-IP limiter. In-memory, so it is best-effort on serverless. */
export function rateLimited(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

const Body = z.object({ text: z.string().min(1).max(MAX_CHARS) });

export async function handleReview(body: unknown, ip: string): Promise<{ status: number; json: unknown }> {
  if (rateLimited(ip)) return { status: 429, json: { error: "Too many requests. Please wait a minute and try again." } };
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    return { status: 400, json: { error: `Please paste a request between 1 and ${MAX_CHARS} characters.` } };
  }
  try {
    // Note: the request text is never logged by our code.
    const result = await runPipeline(parsed.data.text);
    return { status: 200, json: result };
  } catch (e) {
    return { status: 400, json: { error: e instanceof Error ? e.message : "Could not review this request." } };
  }
}
