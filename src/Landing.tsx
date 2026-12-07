import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";
import { LogoWord } from "./Logo";

const DEMO_QUESTIONS = [
  "1. You wrote \"before Diwali\". What exact date should this be delivered by?",
  "2. For online ordering, how will customers pay, and how will orders reach you?",
  "3. Besides the menu page, which other pages do you need?",
].join("\n");

async function copyDemo() {
  try { await navigator.clipboard.writeText(DEMO_QUESTIONS); } catch { /* clipboard blocked: the label still confirms the click */ }
}

const NAV = [
  ["#sandbox", "Live review"],
  ["#how", "How it works"],
  ["#guards", "Verification"],
  ["#stories", "Why we built it"],
] as const;

export default function Landing({ onStart }: { onStart: () => void }) {
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setMenu(false); toggleRef.current?.focus(); }
    };
    const onResize = () => { if (window.innerWidth >= 768) setMenu(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
  }, [menu]);

  return (
    <div className="bg-canvas text-ink font-sans antialiased min-h-screen flex flex-col">
      <header className="border-b border-border bg-white shadow-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LogoWord size={34} />
          </div>
          <nav aria-label="Main" className="hidden md:flex items-center gap-8 text-sm font-medium text-muted">
            {NAV.map(([href, label]) => <a key={href} href={href} className="hover:text-ink">{label}</a>)}
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-full overflow-hidden border border-border" aria-hidden="true">
                <Avatar name="Jayesh" hue={18} variant="cap" />
              </div>
              <span className="text-xs font-medium text-muted">No login required</span>
            </div>
            <button type="button" onClick={onStart} className="px-4 py-2 rounded-lg bg-ink text-white text-sm font-semibold hover:bg-accent transition-colors">
              Paste request
            </button>
            <button
              ref={toggleRef} type="button" className="md:hidden w-11 h-11 -mr-2 flex items-center justify-center rounded-lg border border-border text-ink hover:bg-subtle"
              aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} aria-controls="mobile-menu"
              onClick={() => setMenu((m) => !m)}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        {menu && (
          <nav id="mobile-menu" aria-label="Mobile" className="md:hidden border-t border-border bg-white shadow-lg">
            <ul className="max-w-6xl mx-auto px-6 py-2">
              {NAV.map(([href, label]) => (
                <li key={href}>
                  <a href={href} onClick={() => setMenu(false)} className="block py-3 text-base font-medium text-ink border-b border-border last:border-0 hover:text-accent">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/* Hero + Live Sandbox */}
        <section id="sandbox" className="scroll-mt-20 max-w-6xl mx-auto px-6 pt-16 pb-20">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-soft text-accent text-xs font-semibold mb-5">
              <span>Evidence-first project brief review</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-ink mb-4 text-balance">
              Turn one messy client text into a verified brief.
            </h1>
            <p className="text-lg text-muted max-w-2xl mx-auto text-pretty">
              Stop guessing what &ldquo;modern&rdquo; or &ldquo;quickly&rdquo; means. BriefReady quotes your client&rsquo;s exact
              words, flags what is vague, and ranks the questions to ask first.
            </p>
          </div>

          <div className="bg-subtle border border-border rounded-2xl p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-sm">
            <div className="lg:col-span-5 bg-card border border-border rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-accent-soft text-accent flex items-center justify-center font-bold text-sm border border-border">
                    MB
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">Meera&rsquo;s Bakery</p>
                    <p className="text-xs text-muted">WhatsApp message &middot; made-up example</p>
                  </div>
                </div>
                <span className="font-mono text-xs text-muted">38 words</span>
              </div>
              <p className="font-mono text-sm text-ink leading-relaxed bg-subtle p-4 rounded-lg border border-border">
                &ldquo;Hi, I need a modern website for my bakery quickly. It should have{" "}
                <span className="bg-confirmed-bg text-confirmed px-1 rounded">a menu page</span> and{" "}
                <span className="bg-confirmed-bg text-confirmed px-1 rounded">online ordering</span>. Keep the design simple.
                I&rsquo;ll send the photos later. Budget is flexible. Need it{" "}
                <span className="bg-unclear-bg text-unclear px-1 rounded">before Diwali</span>.&rdquo;
              </p>
              <div className="flex items-center justify-between text-xs text-muted">
                <span>In-memory only</span>
                <button type="button" onClick={onStart} className="text-accent font-semibold hover:underline">
                  Try your own text
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-full bg-confirmed-bg text-confirmed">4 Confirmed</span>
                  <span className="px-2.5 py-1 rounded-full bg-unclear-bg text-unclear">5 Unclear</span>
                  <span className="px-2.5 py-1 rounded-full bg-missing-bg text-missing">5 Missing</span>
                </div>
                <button
                  type="button"
                  onClick={() => { void copyDemo().then(() => setCopied(true)); }}
                  aria-live="polite"
                  className="px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-90"
                >
                  {copied ? "Copied!" : "Copy Ask-first questions"}
                </button>
              </div>

              <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Menu page &amp; online ordering</p>
                  <p className="font-mono text-xs text-muted mt-0.5">Quote: &ldquo;a menu page and online ordering&rdquo;</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-confirmed-bg text-confirmed text-xs font-semibold flex-shrink-0">Confirmed</span>
              </div>

              <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Deadline: &ldquo;before Diwali&rdquo;</p>
                  <p className="text-xs text-muted mt-0.5">No exact calendar date stated</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-unclear-bg text-unclear text-xs font-semibold flex-shrink-0">Unclear</span>
              </div>

              <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Payment &amp; order handling</p>
                  <p className="text-xs text-muted mt-0.5">Required for online ordering &middot; Marked To be confirmed</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-missing-bg text-missing text-xs font-semibold flex-shrink-0">Missing</span>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 max-w-6xl mx-auto px-6 py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-2">How it works</p>
            <h2 className="text-3xl font-bold tracking-tight text-ink mb-3">From a pasted message to a ready brief in four steps</h2>
            <p className="text-muted">No account, no setup. About a minute from paste to a copied list of questions.</p>
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              ["1", "Paste", "Drop in one client message from chat or email. Samples are one click away."],
              ["2", "Review", "See Confirmed, Unclear and Missing points beside the original text, each with the client\u2019s exact words."],
              ["3", "Edit", "Change labels or wording, delete points, mark items as not needed. Everything stays in your hands."],
              ["4", "Copy", "Copy the brief, checklist or ranked questions as plain text or Markdown."],
            ].map(([n, t, d]) => (
              <li key={n} className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                <span className="w-9 h-9 rounded-full bg-accent text-white font-bold flex items-center justify-center mb-4">{n}</span>
                <h3 className="font-bold text-ink mb-1">{t}</h3>
                <p className="text-sm text-muted leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Verification */}
        <section id="guards" className="scroll-mt-20 bg-subtle border-y border-border py-20">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-2">Verification</p>
              <h2 className="text-3xl font-bold tracking-tight text-ink mb-3">The trust decision lives in code, not in a prompt</h2>
              <p className="text-muted">A point is only Confirmed after it passes every layer. Checks can downgrade a point, never upgrade it.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                ["01", "Quote check", "Every point carries verbatim proof", "If a proposed quote does not appear in the client\u2019s message, the point is Unverified and kept out of your brief."],
                ["02", "Deterministic guards", "Numbers, hedges and negations are caught", "Invented page counts, hedges like \u201cmaybe\u201d and fuzzy words like \u201cflexible\u201d or \u201cquickly\u201d are downgraded automatically."],
                ["03", "Plain-text handoff", "Copy the brief, checklist or questions", "Built for freelancers and small teams who need one shared written understanding before starting."],
              ].map(([n, k, h, d]) => (
                <div key={n} className="bg-card border border-border rounded-2xl p-7 shadow-sm">
                  <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-3">{n} &middot; {k}</p>
                  <h3 className="text-lg font-bold text-ink mb-2">{h}</h3>
                  <p className="text-sm text-muted leading-relaxed">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why we built it this way */}
        <section id="stories" className="scroll-mt-20 max-w-6xl mx-auto px-6 py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-2">Why we built it</p>
            <h2 className="text-3xl font-bold tracking-tight text-ink">Why we built it this way</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {[
              { name: "Drashti Jain", role: "Frontend, UI/UX & documentation", hue: 204, variant: "buns" as const,
                quote: "Showing the client\u2019s own words next to each open question makes scope conversations calm and objective." },
              { name: "Jayesh", role: "Team lead, backend & AI/ML", hue: 18, variant: "cap" as const,
                quote: "The rule we built the whole product around: never let an assumption pass as a confirmed requirement." },
            ].map((p) => (
              <figure key={p.name} className="h-full bg-card border border-border rounded-2xl p-8 shadow-sm flex flex-col justify-between gap-8">
                <div>
                  <span aria-hidden className="block text-6xl leading-none text-accent/25 font-serif select-none">&ldquo;</span>
                  <blockquote className="text-xl text-ink leading-relaxed text-pretty -mt-2">{p.quote}</blockquote>
                </div>
                <figcaption className="flex items-center gap-4 pt-6 border-t border-border">
                  <div className="w-14 h-14 flex-shrink-0 rounded-full overflow-hidden border-2 border-white shadow ring-1 ring-border">
                    <Avatar name={p.name} hue={p.hue} variant={p.variant} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ink">{p.name}</p>
                    <p className="text-xs text-muted">{p.role} &middot; Team Punarjay</p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="max-w-6xl mx-auto px-6 pb-20">
          <div className="bg-ink rounded-3xl px-8 py-14 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white mb-3">Got a vague client message waiting?</h2>
            <p className="text-slate-300 mb-7 max-w-xl mx-auto">Paste it in and see what is confirmed, what is unclear and what to ask first.</p>
            <button type="button" onClick={onStart} className="px-6 py-3 rounded-lg bg-white text-ink font-semibold hover:bg-accent-soft transition-colors">
              Paste request
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-muted">
          <LogoWord size={24} />
          <span>Team Punarjay &middot; Drafts only, you decide what is final</span>
        </div>
      </footer>
    </div>
  );
}
