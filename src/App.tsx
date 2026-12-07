import { useMemo, useState } from "react";
import { briefToMarkdown, mdToPlain } from "../shared/brief";
import { finalize } from "../shared/finalize";
import { CATEGORIES, MAX_CHARS, type Category, type Label, type ReviewItem, type ReviewResponse } from "../shared/types";
import { findQuote } from "../server/verify";
import { reviewRequest } from "./api";
import { SAMPLES } from "./samples";
import { navigate } from "./router";
import Logo from "./Logo";

type Filter = "all" | Exclude<Label, "unverified">;
type Tab = "brief" | "checklist" | "questions";

const LABEL_TEXT: Record<Label, string> = {
  confirmed: "Confirmed", unclear: "Unclear", missing: "Missing", unverified: "Unverified",
};
const LABEL_ICON: Record<Label, string> = { confirmed: "✓", unclear: "?", missing: "✕", unverified: "!" };

interface Seg { text: string; label?: Label; id?: string }

function buildSegments(text: string, items: ReviewItem[], selectedId: string | null): Seg[] {
  const spans = items
    .filter((i) => i.span && (i.label === "confirmed" || i.label === "unclear"))
    .map((i) => ({ id: i.id, label: i.label, start: i.span!.start, end: i.span!.end }));
  spans.sort((a, b) => Number(b.id === selectedId) - Number(a.id === selectedId) || a.start - b.start);
  const used: typeof spans = [];
  for (const s of spans) if (!used.some((u) => u.start < s.end && s.start < u.end)) used.push(s);
  used.sort((a, b) => a.start - b.start);
  const out: Seg[] = [];
  let pos = 0;
  for (const u of used) {
    if (u.start > pos) out.push({ text: text.slice(pos, u.start) });
    out.push({ text: text.slice(u.start, u.end), label: u.label, id: u.id });
    pos = u.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

function sensitiveWarning(text: string): string | null {
  const found: string[] = [];
  if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(text)) found.push("an email address");
  if (/(?:\+?\d[\s-]?){10,}/.test(text)) found.push("a phone number");
  if (/https?:\/\/\S+/.test(text)) found.push("a link");
  return found.length ? `Your text seems to contain ${found.join(", ")}. Consider removing it before analysing.` : null;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export default function ReviewPage() {
  const [text, setText] = useState("");
  const [data, setData] = useState<ReviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [tab, setTab] = useState<Tab>("brief");
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [briefOverride, setBriefOverride] = useState<string | null>(null);
  const [qEdits, setQEdits] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [promoting, setPromoting] = useState<{ id: string; statement: string; note: string } | null>(null);
  const emptyAdd = { open: false, category: "feature" as Category, label: "unclear" as "confirmed" | "unclear", statement: "", quote: "", note: "" };
  const [add, setAdd] = useState(emptyAdd);

  const warn = useMemo(() => sensitiveWarning(text), [text]);

  function tabKeys(e: React.KeyboardEvent) {
    const order: Tab[] = ["brief", "checklist", "questions"];
    const at = order.indexOf(tab);
    let next = at;
    if (e.key === "ArrowRight") next = (at + 1) % order.length;
    else if (e.key === "ArrowLeft") next = (at + order.length - 1) % order.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = order.length - 1;
    else return;
    e.preventDefault();
    setTab(order[next]);
    window.setTimeout(() => document.getElementById(`tab-${order[next]}`)?.focus(), 0);
  }

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1800);
  }

  async function analyse() {
    setLoading(true); setError(null); setNotice(null);
    try {
      const r = await reviewRequest(text);
      setData(r); setSelectedId(null); setFilter("all"); setTab("brief");
      setEditing(null); setDismissed([]); setBriefOverride(null); setQEdits({}); setDone({});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function clearAll() {
    setText(""); setData(null); setError(null); setSelectedId(null); setEditing(null);
    setDismissed([]); setBriefOverride(null); setQEdits({}); setDone({}); setNotice(null);
  }

  function apply(items: ReviewItem[], nextDismissed = dismissed) {
    if (!data) return;
    setData({ ...data, ...finalize(items, data.projectType, nextDismissed) });
    setQEdits({});
  }

  function setLabel(item: ReviewItem, label: "confirmed" | "unclear") {
    if (!data) return;
    if (label === "confirmed" && !item.quote) {
      // No client quote: ask for a typed source (for example "client confirmed on call").
      setNotice(null);
      setPromoting({ id: item.id, statement: item.statement, note: item.note ?? "" });
      return;
    }
    setNotice(null);
    apply(data.items.map((i) => i.id === item.id
      ? { ...i, label, edited: true, conflict: label === "confirmed" ? false : i.conflict,
          reason: label === "confirmed" ? "Confirmed by you, based on the quote." : "Marked unclear by you." }
      : i));
  }

  function confirmWithSource() {
    if (!data || !promoting) return;
    const note = promoting.note.trim();
    const statement = promoting.statement.trim();
    if (!note || !statement) { setNotice("Add the point text and where it was confirmed, for example “client confirmed on call”."); return; }
    setNotice(null);
    apply(data.items.map((i) => {
      if (i.id !== promoting.id) return i;
      const base = { ...i, statement, label: "confirmed" as const, edited: true, conflict: false, note, reason: `Source: ${note}` };
      return i.source === "checklist" ? { ...base, id: `u${Date.now()}`, source: "user" as const } : base;
    }));
    setPromoting(null);
  }

  function addPoint() {
    if (!data) return;
    const statement = add.statement.trim();
    const quoteIn = add.quote.trim();
    const note = add.note.trim();
    if (!statement) { setNotice("Write the point first."); return; }
    let quote: string | null = null;
    let span: { start: number; end: number } | null = null;
    if (quoteIn) {
      span = findQuote(data.original, quoteIn);
      if (!span) { setNotice("That phrase is not in the request. Copy the client's words exactly, or leave the quote empty and give a source."); return; }
      quote = data.original.slice(span.start, span.end).trim();
    }
    if (add.label === "confirmed" && !quote && !note) { setNotice("A Confirmed point needs the client's words or a source, for example “client confirmed on call”."); return; }
    setNotice(null);
    const item: ReviewItem = {
      id: `u${Date.now()}`, category: add.category, label: add.label, statement, quote, span,
      reason: quote ? "Added by you." : note ? `Source: ${note}` : "Added by you, with no quote.",
      source: "user", edited: true, note: note || undefined,
    };
    apply([...data.items, item]);
    setAdd(emptyAdd);
  }

  function remove(item: ReviewItem) {
    if (!data) return;
    if (item.source === "checklist") {
      const next = [...dismissed, item.id.replace("missing-", "")];
      setDismissed(next);
      apply(data.items, next);
    } else {
      apply(data.items.filter((i) => i.id !== item.id));
    }
  }

  function saveEdit() {
    if (!data || !editing) return;
    const value = editing.value.trim();
    if (value) apply(data.items.map((i) => (i.id === editing.id ? { ...i, statement: value, edited: true } : i)));
    setEditing(null);
  }

  const counts = useMemo(() => {
    const c = { confirmed: 0, unclear: 0, missing: 0, unverified: 0 };
    data?.items.forEach((i) => { c[i.label]++; });
    return c;
  }, [data]);

  const visible = data ? data.items.filter((i) => (filter === "all" ? i.label !== "unverified" : i.label === filter)) : [];
  const unverified = data?.items.filter((i) => i.label === "unverified") ?? [];
  const briefMd = data ? briefOverride ?? briefToMarkdown(data.brief) : "";
  const qText = (id: string, fallback: string) => qEdits[id] ?? fallback;

  async function doCopy(label: string, value: string) {
    flash((await copy(value)) ? `${label} copied` : "Copy failed. Select the text and copy it manually.");
  }


  return (
    <>
      <main className="app" id="main" tabIndex={-1}>
      <header className="top">
        <div>
          <a className="back-home" href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Logo size={22} /> &larr; BriefReady home</span>
          </a>
          <h1>Review a request</h1>
          <p className="tag">Paste a client request. See what is confirmed, what is unclear and what is missing.</p>
        </div>
        {data && <button className="ghost" onClick={clearAll}>Clear everything</button>}
      </header>

      <p className="privacy" role="note">
        Your text is sent to an AI provider (Groq) for analysis. Our server does not save or log it, but please do not paste
        passwords, ID numbers or confidential client details. Everything here is a draft: you decide what is final.
      </p>

      {!data && (
        <section className="input" aria-labelledby="in-h">
          <h2 id="in-h">1. Paste the request</h2>
          <label htmlFor="req" className="sr">Client request</label>
          <textarea
            id="req" value={text} maxLength={MAX_CHARS} rows={9}
            onChange={(e) => setText(e.target.value)}
            placeholder={'For example: "Build a modern website quickly."'}
          />
          <div className="row">
            <span className="count">{text.length} / {MAX_CHARS}</span>
            <span className="samples">
              Try a sample:{" "}
              {SAMPLES.map((s) => (
                <button key={s.name} type="button" className="link" onClick={() => setText(s.text)}>{s.name}</button>
              ))}
            </span>
          </div>
          {warn && <p className="warn" role="alert">{warn}</p>}
          <p className="sr" role="status">{loading ? "Reviewing your request, please wait." : ""}</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={loading || !text.trim()} aria-busy={loading} onClick={analyse}>
            {loading ? "Reviewing…" : "Review request"}
          </button>
        </section>
      )}

      {data && (
        <>
          <p className="sr" role="status">{`Review ready: ${counts.confirmed} confirmed, ${counts.unclear} unclear, ${counts.missing} missing.`}</p>
          {data.mode === "fallback" && <p className="banner" role="status">{data.notice}</p>}
          {notice && <p className="warn" role="alert">{notice}</p>}
          <div className="review-grid">
            <section aria-labelledby="orig-h" className="panel">
              <h2 id="orig-h">Original request</h2>
              <div className="original" aria-label="Original request with highlighted phrases">
                {buildSegments(data.original, data.items, selectedId).map((s, k) =>
                  s.label ? (
                    <mark key={k} role="button" tabIndex={0} aria-pressed={s.id === selectedId} aria-label={`${s.label === "confirmed" ? "Confirmed" : "Unclear"} phrase: ${s.text}. Show its point.`}
                      className={`m-${s.label}${s.id === selectedId ? " sel" : ""}`} onClick={() => setSelectedId(s.id!)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedId(s.id!); } }}>
                      {s.text}
                    </mark>
                  ) : <span key={k}>{s.text}</span>,
                )}
              </div>
              <button className="ghost small" onClick={() => { setData(null); setNotice(null); }}>Edit request</button>
            </section>

            <section aria-labelledby="pts-h" className="panel">
              <h2 id="pts-h">Review</h2>
              <div className="tabs" role="group" aria-label="Filter points">
                {(["all", "confirmed", "unclear", "missing"] as Filter[]).map((f) => (
                  <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>
                    {f === "all" ? `All ${counts.confirmed + counts.unclear + counts.missing}` : `${LABEL_TEXT[f]} ${counts[f]}`}
                  </button>
                ))}
              </div>
              <ul className="items">
                {visible.map((i) => (
                  <li key={i.id} className={`item l-${i.label}${selectedId === i.id ? " sel" : ""}`}>
                    <div className="head">
                      <span className={`pill p-${i.label}`}>{LABEL_ICON[i.label]} {LABEL_TEXT[i.label]}</span>
                      {i.source === "user" ? <span className="edited">added by you</span> : i.edited && <span className="edited">edited by you</span>}
                      {i.conflict && <span className="edited">conflict</span>}
                    </div>
                    {editing?.id === i.id ? (
                      <div>
                        <label className="sr" htmlFor={`e-${i.id}`}>Edit point</label>
                        <textarea id={`e-${i.id}`} autoFocus rows={2} value={editing.value} onChange={(e) => setEditing({ id: i.id, value: e.target.value })} />
                        <button className="small primary" onClick={saveEdit}>Save</button>{" "}
                        <button className="small ghost" onClick={() => setEditing(null)}>Cancel</button>
                      </div>
                    ) : (
                      <button className="statement" onClick={() => setSelectedId(i.quote ? i.id : null)} aria-label={`${i.statement}. ${i.quote ? "Show quote in original." : ""}`}>
                        {i.statement}
                      </button>
                    )}
                    {i.quote && <p className="quote">“{i.quote}”</p>}
                    {i.reason && <p className="reason">{i.reason}</p>}
                    <div className="actions">
                      {i.label === "missing" && <button className="small ghost" onClick={() => setLabel(i, "confirmed")}>Mark confirmed (add source)</button>}
                      {i.label !== "missing" && editing?.id !== i.id && (
                        <button className="small ghost" onClick={() => setEditing({ id: i.id, value: i.statement })}>Edit</button>
                      )}
                      {i.label === "unclear" && <button className="small ghost" onClick={() => setLabel(i, "confirmed")}>Mark confirmed</button>}
                      {i.label === "confirmed" && <button className="small ghost" onClick={() => setLabel(i, "unclear")}>Mark unclear</button>}
                      <button className="small ghost" onClick={() => remove(i)}>{i.label === "missing" ? "Not needed" : "Delete"}</button>
                    </div>
                    {promoting?.id === i.id && (
                      <div className="promote">
                        <label className="sr" htmlFor={`ps-${i.id}`}>Point text</label>
                        <textarea id={`ps-${i.id}`} autoFocus rows={2} value={promoting.statement} onChange={(e) => setPromoting({ ...promoting, statement: e.target.value })} />
                        <label className="sr" htmlFor={`pn-${i.id}`}>Source</label>
                        <input id={`pn-${i.id}`} className="txt" placeholder="Where was this confirmed? e.g. client confirmed on call" value={promoting.note} onChange={(e) => setPromoting({ ...promoting, note: e.target.value })} />
                        <div className="actions">
                          <button className="small primary" onClick={confirmWithSource}>Confirm with source</button>
                          <button className="small ghost" onClick={() => setPromoting(null)}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
                {!visible.length && <li className="empty">Nothing here.</li>}
              </ul>
              {add.open ? (
                <div className="addbox">
                  <h3>Add your own point</h3>
                  <div className="addrow">
                    <select aria-label="Category" value={add.category} onChange={(e) => setAdd({ ...add, category: e.target.value as Category })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select aria-label="Label" value={add.label} onChange={(e) => setAdd({ ...add, label: e.target.value as "confirmed" | "unclear" })}>
                      <option value="unclear">Unclear</option>
                      <option value="confirmed">Confirmed</option>
                    </select>
                  </div>
                  <input className="txt" aria-label="Point" placeholder="The point, in your words" value={add.statement} onChange={(e) => setAdd({ ...add, statement: e.target.value })} />
                  <input className="txt" aria-label="Client quote" placeholder="Client's exact words from the request (optional)" value={add.quote} onChange={(e) => setAdd({ ...add, quote: e.target.value })} />
                  <input className="txt" aria-label="Source" placeholder="Or a source, e.g. client confirmed on call" value={add.note} onChange={(e) => setAdd({ ...add, note: e.target.value })} />
                  <div className="actions">
                    <button className="small primary" onClick={addPoint}>Add point</button>
                    <button className="small ghost" onClick={() => { setAdd(emptyAdd); setNotice(null); }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <button className="small ghost addbtn" onClick={() => setAdd({ ...add, open: true })}>+ Add your own point</button>
              )}
              {unverified.length > 0 && (
                <details className="unver">
                  <summary>{unverified.length} AI suggestion{unverified.length > 1 ? "s" : ""} removed (not in the request)</summary>
                  <ul>
                    {unverified.map((u) => (
                      <li key={u.id}>
                        <strong>{u.statement}</strong>
                        <p className="reason">{u.reason}</p>
                        <button className="small ghost" onClick={() => remove(u)}>Dismiss</button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>

            <section aria-labelledby="out-h" className="panel">
              <h2 id="out-h">Draft output</h2>
              <div className="tabs" role="tablist" aria-label="Output" onKeyDown={tabKeys}>
                {(["brief", "checklist", "questions"] as Tab[]).map((t) => (
                  <button key={t} type="button" role="tab" id={`tab-${t}`} aria-controls={`panel-${t}`} aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                    {t === "brief" ? "Brief" : t === "checklist" ? "Checklist" : `Questions ${data.questions.length}`}
                  </button>
                ))}
              </div>

              {tab === "brief" && (
                <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief">
                  <p className="hint">Built only from Confirmed points. Everything else says “To be confirmed”. You can edit the text.</p>
                  <label className="sr" htmlFor="brief">Brief</label>
                  <textarea id="brief" className="doc" rows={16} value={briefMd} onChange={(e) => setBriefOverride(e.target.value)} />
                  {briefOverride !== null && (
                    <p className="hint">You edited this text, so it will not change when you change points. <button className="link" onClick={() => setBriefOverride(null)}>Reset to generated</button></p>
                  )}
                  <div className="actions">
                    <button className="primary small" onClick={() => doCopy("Brief", mdToPlain(briefMd))}>Copy as text</button>
                    <button className="ghost small" onClick={() => doCopy("Markdown", briefMd)}>Copy as Markdown</button>
                  </div>
                </div>
              )}

              {tab === "checklist" && (
                <div role="tabpanel" id="panel-checklist" aria-labelledby="tab-checklist">
                  <p className="hint">Deliverables the client actually asked for.</p>
                  {data.checklist.length ? (
                    <ul className="check">
                      {data.checklist.map((c) => (
                        <li key={c.text}>
                          <label>
                            <input type="checkbox" checked={Boolean(done[c.text])} onChange={(e) => setDone({ ...done, [c.text]: e.target.checked })} /> {c.text}
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="empty">No confirmed deliverables yet. Ask the client first.</p>}
                  <div className="actions">
                    <button className="primary small" disabled={!data.checklist.length}
                      onClick={() => doCopy("Checklist", data.checklist.map((c) => `- [${done[c.text] ? "x" : " "}] ${c.text}`).join("\n"))}>
                      Copy checklist
                    </button>
                  </div>
                </div>
              )}

              {tab === "questions" && (
                <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions">
                  <p className="hint">Most blocking first. The first three are the ones to send if you are in a hurry. Edit any question before copying.</p>
                  <ol className="qs">
                    {data.questions.map((q) => (
                      <li key={q.id}>
                        {q.askFirst && <span className="first">Ask first</span>}
                        <label className="sr" htmlFor={`q-${q.id}`}>Question</label>
                        <textarea id={`q-${q.id}`} rows={2} value={qText(q.id, q.text)} onChange={(e) => setQEdits({ ...qEdits, [q.id]: e.target.value })} />
                      </li>
                    ))}
                  </ol>
                  {!data.questions.length && <p className="empty">No open questions.</p>}
                  <div className="actions">
                    <button className="primary small" disabled={!data.questions.length}
                      onClick={() => doCopy("Top 3 questions", data.questions.filter((q) => q.askFirst).map((q, i) => `${i + 1}. ${qText(q.id, q.text)}`).join("\n"))}>
                      Copy top 3
                    </button>
                    <button className="ghost small" disabled={!data.questions.length}
                      onClick={() => doCopy("All questions", data.questions.map((q, i) => `${i + 1}. ${qText(q.id, q.text)}`).join("\n"))}>
                      Copy all
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      <footer>Only confirmed details are used in the brief. You always have the final say.</footer>
      {toast && <div className="toast" role="status">{toast}</div>}
      </main>
    </>
  );
}
