import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runPipeline } from "../server/pipeline";

// A tiny fake of the Groq chat-completions endpoint, to test the real HTTP client code.
let server: http.Server;
let replies: string[] = [];
let calls = 0;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    req.on("data", () => undefined);
    req.on("end", () => {
      calls++;
      const next = replies.shift();
      if (next === "__500__") { res.statusCode = 500; res.end("{}"); return; }
      if (next === "__hang__") { setTimeout(() => { try { res.end("{}"); } catch { /* closed */ } }, 400); return; }
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { content: next ?? "{}" } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  process.env.GROQ_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.GROQ_API_KEY = "test-key";
});
afterAll(() => { server.close(); delete process.env.GROQ_BASE_URL; delete process.env.GROQ_API_KEY; });
beforeEach(() => { replies = []; calls = 0; process.env.ENTAILMENT = "on"; delete process.env.GROQ_TIMEOUT_MS; process.env.GROQ_RETRY_DELAY_MS = "10"; });

const TEXT = "I need a website with a contact form. Keep it simple.";
const good = JSON.stringify({ items: [
  { category: "deliverable", statement: "Website", quote: "a website", label: "confirmed", reason: "" },
  { category: "feature", statement: "Contact form", quote: "a contact form", label: "confirmed", reason: "" },
  { category: "feature", statement: "Live chat", quote: "a live chat widget", label: "confirmed", reason: "" },
]});

describe("real Groq client against a fake server", () => {
  it("runs extraction then the meaning check and applies the verifier", async () => {
    replies = [good, JSON.stringify({ results: [{ id: "a1", verdict: "SUPPORTED" }, { id: "a2", verdict: "SUPPORTED" }] })];
    const r = await runPipeline(TEXT);
    expect(r.mode).toBe("full");
    expect(calls).toBe(2);
    expect(r.items.find((i) => i.statement === "Contact form")!.label).toBe("confirmed");
    expect(r.items.find((i) => i.statement === "Live chat")!.label).toBe("unverified");
  });
  it("repairs invalid JSON once", async () => {
    replies = ["not json at all", good, JSON.stringify({ results: [] })];
    const r = await runPipeline(TEXT);
    expect(r.mode).toBe("full");
    expect(calls).toBeGreaterThanOrEqual(2);
  });
  it("falls back when the output stays invalid after one repair", async () => {
    replies = ["nope", "still nope"];
    const r = await runPipeline(TEXT);
    expect(r.mode).toBe("fallback");
    expect(calls).toBe(2);
  });
  it("falls back on an HTTP error", async () => {
    replies = ["__500__"];
    const r = await runPipeline(TEXT);
    expect(r.mode).toBe("fallback");
    expect(r.notice).toMatch(/HTTP 500/);
  });
  it("maps unknown categories to other and unknown labels to unclear", async () => {
    replies = [JSON.stringify({ items: [{ category: "weird", statement: "Contact form", quote: "a contact form", label: "maybe" }] })];
    process.env.ENTAILMENT = "off";
    const r = await runPipeline(TEXT);
    const it = r.items.find((i) => i.statement === "Contact form")!;
    expect(it.category).toBe("other");
    expect(it.label).toBe("unclear");
  });
  it("retries once after a timeout, then succeeds", async () => {
    process.env.GROQ_TIMEOUT_MS = "100";
    process.env.ENTAILMENT = "off";
    replies = ["__hang__", good];
    const r = await runPipeline(TEXT);
    expect(r.mode).toBe("full");
    expect(calls).toBe(2);
  });
  it("falls back when the timeout repeats", async () => {
    process.env.GROQ_TIMEOUT_MS = "100";
    replies = ["__hang__", "__hang__"];
    const r = await runPipeline(TEXT);
    expect(r.mode).toBe("fallback");
    expect(r.notice).toMatch(/timed out/);
  });
});
