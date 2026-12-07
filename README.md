# BriefReady

Paste one client request, get a draft brief that separates what the client **confirmed** from what is **unclear** and what is **missing**. Every confirmed or unclear point quotes the client's own words. The brief is built only from confirmed points; everything else reads *To be confirmed*. You get a ranked list of questions to send back, and you can edit and copy everything.

Team Punarjay: Jayesh (team lead, backend and AI/ML) and Drashti Jain (frontend, UI/UX and documentation).
Built for CodeAstra India 2026, Round 2 (The Build).

## Try it
Open the deployed link and press **Paste request**. That opens the review page at `/review`. Click a sample request (or paste your own) and press **Review request**.
If no AI key is configured on the server, the app runs in a clearly labelled **rules-only fallback mode**.

## Run locally
```bash
npm install
cp .env.example .env      # add your GROQ_API_KEY
npm run dev               # API on :3001, web on :5173
npm test                  # 48 tests
npm run eval              # runs data/test-requests.json (40 requests) through the pipeline
```
Needs Node 20 or newer.

## Deploy (Vercel)
Import the repo into Vercel. `vercel.json` rewrites page routes such as `/review` to the app and gives the API a 60 second limit (the extraction call may retry once after a timeout, so check that your plan allows it). Set `GROQ_API_KEY` (and optionally `GROQ_MODEL`, `ENTAILMENT`) in the project's environment variables. The Vite app is the frontend and `api/review.ts` is the serverless API. `npm start` also runs the same API as a plain Express server that serves the built `dist/` folder.

## How it works
```
Browser (React) --text only--> API
  1 Input processing     normalise, cap length (4000 chars), keep character offsets
  2 Rule pre-pass        vague terms, dates, durations, page counts, amounts, client responsibilities, project type
  3 LLM extraction       Groq, strict JSON, every point must carry a quote   (the only AI step that writes points)
  4 Schema validation    Zod, one repair retry
  5 Quote verification   quote must appear word for word in the request, else the point becomes Unverified and stays out of the brief
  6 Semantic checks      hedge guard, number/date guard, negation guard, then a small LLM meaning check (SUPPORTED / PARTLY / NOT_SUPPORTED)
  7 Consolidation        merge duplicates, rule-vs-AI downgrade, conflict detection, missing checklist fields by project type
                         (website, app, design, content), including conditional ones such as payment handling and other pages
  8 Question ranking     template questions that quote the client, most blocking first, top three marked "Ask first"
  9 Brief rendering      template only, Confirmed points only
Browser: side-by-side review, edit, brief / checklist / questions, copy
```
Key rule: **verification can only downgrade a point, never upgrade it.** An exact quote match proves the quote exists, not that the AI read it correctly, so the later layers (guards, meaning check, rules) and the user's own review exist to catch interpretation errors. None of them is perfect.

Code map: `shared/` (types, checklist, questions, brief, finalize; used by server and browser), `server/` (rules, groq, verify, consolidate, pipeline, handler), `api/review.ts` (Vercel), `src/` (React UI: `Landing.tsx` at `/`, `App.tsx` review page at `/review`, tiny router in `router.ts`, `Logo.tsx`, `Avatar.tsx`), `tests/`, `scripts/eval.ts`, `data/test-requests.json`.

## What is built, and what is not
| Feature | Status |
|---|---|
| Paste box, samples, sensitive-data warning, length cap | Built |
| Side-by-side original + labelled review, click to highlight | Built |
| Confirmed / Unclear / Missing with quotes | Built |
| Quote verification, hedge / number / negation guards | Built |
| LLM meaning check (can be switched off with `ENTAILMENT=off`) | Built |
| Vague-term, date, duration, amount, page-count rules (incl. a few Hinglish words) | Built |
| Duplicate merge and conflict detection (pages, budget, dates) | Built |
| Missing-decision checklist by project type (website, app, design, content), incl. conditional payment and other-pages fields | Built |
| Edit text, change label, delete, "not needed" | Built |
| Add your own point (with the client's exact words or a typed source) | Built |
| Promote a point with no quote to Confirmed by typing a source (e.g. "client confirmed on call") | Built |
| Brief, checklist, ranked questions, editable, copy as text / Markdown | Built |
| Rules-only fallback when the LLM fails; one retry after a timeout | Built |
| Rate limiting (20 requests per minute per IP, in memory) | Built (best-effort on serverless) |
| Landing page with a mobile menu (hamburger below 768px: keyboard operable, closes on Escape, link tap or resize) | Built; not tested on a real phone |
| Accessibility: skip link, landmarks, keyboard-operable highlights and tabs (arrow keys), live status messages, text + icon + underline style for labels, contrast checked (4.5:1 or better), reduced-motion support | Built; checked by code review and a contrast calculation, not with a screen reader |
| Client-reply box, PDF export, dark mode | Not built |
| Full Hinglish support | Partial (rules only) |

## Testing
`npm test` runs 48 tests: quote matching, each guard, the rule layer, the conditional checklist fields and content project type, the pipeline with a mocked LLM (made-up quote, wrong number, hedge, unsupported meaning, prompt-injection text), conflict handling, the fallback, and the real HTTP client against a fake Groq server (invalid JSON repair, HTTP error, timeout then retry, unknown labels).
`npm run eval` runs `data/test-requests.json`: 40 synthetic requests written for this project, in the nine categories from the plan. 10 are marked `dev` (used for tuning rules and prompts) and 30 `held-out` (report these). It prints success rate, timing, fabricated-quote rate and, for the 27 requests with gold labels, precision, recall, label accuracy and a confusion matrix (gold label vs produced label), plus a missing-field detection rate for the 11 requests that list gold Missing fields (`goldMissing`), split by dev / held-out / all, and writes a per-category breakdown to `eval-results.json`. With no `GROQ_API_KEY` it measures only the rules-only fallback, and it says so. Gold sets list only some points per request, so the unsupported-confirmation rate overstates errors; treat the numbers as a smoke test, not as a benchmark. All test requests are synthetic (none are real client messages), and labelling was not done by two independent people.

## Privacy and security
- The Groq key is read from environment variables on the server and never sent to the browser.
- The request text is sent to Groq for analysis. Our code does not store it or write it to logs; Vercel and Groq may keep their own platform logs under their own terms. Check Groq's current data-controls settings (Zero Data Retention) for your key.
- All text is rendered as plain text, never as HTML. The request is passed to the model as delimited, untrusted data and the model's output is schema-checked and quote-verified.

## Disclosure
- LLM: Groq-hosted open model (see `GROQ_MODEL`).
- Libraries: React, Vite, Express, Zod, Vitest, tsx, TypeScript, dotenv.
- The code in this repository was written with significant AI assistance (Claude by Anthropic) and reviewed, run and tested by the team. Test requests in `data/` are synthetic and written for this project.

## Known limitations
The meaning check and the extraction depend on the LLM, so some wrong labels will still get through; every point shows its evidence so the user can catch them. The rules layer is English-first. The in-memory rate limiter resets between serverless instances. Serverless time limits apply (see `vercel.json`). Points you add or promote are not re-checked for conflicts in the browser. Only the extraction call retries after a timeout; the meaning check does not, and a failed meaning check leaves points Unclear.
