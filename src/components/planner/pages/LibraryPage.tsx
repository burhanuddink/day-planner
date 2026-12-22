"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, BookMarked, BookOpen, Flame, GraduationCap, Languages, Plus, Star, Trash2 } from "lucide-react";
import { Eyebrow, Meter, Metric, Panel, PanelHead } from "../ui";
import { TONE, uid, type Tone } from "../store";
import { burst } from "../motion";
import { bookById, booksRead, finishCurrent, libraryStore, patchBook, readPages, setStatus, startReading, type Book, type BookStatus, type Motif } from "../data/library";
import { Bars, Empty, Field, PageTitle, Sheet, ToneRow } from "./kit";

const MOTIF: Record<Motif, string> = { lantern: "🏮", wave: "🌊", sun: "☀️", leaf: "🍃", moon: "🌙", mountain: "⛰️", bird: "🕊️", bread: "🥖" };

function Cover({ b, w = 96 }: { b: Book; w?: number }) {
  const h = Math.round(w * 1.48);
  return (
    <div className="relative flex shrink-0 flex-col justify-between overflow-hidden rounded-lg p-2.5 text-white shadow-md" style={{ width: w, height: h, background: TONE[b.tone].bg }}>
      <span className="absolute -right-2 -bottom-3 opacity-80" style={{ fontSize: w * 0.6 }} aria-hidden>
        {MOTIF[b.motif]}
      </span>
      <p className="dl-display relative leading-[1.05]" style={{ fontSize: Math.max(12, w / 7) }}>
        {b.title}
      </p>
      <p className="relative text-[10px] font-semibold opacity-85">{b.author}</p>
    </div>
  );
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} onClick={() => onChange(n === value ? 0 : n)} aria-label={`${n} stars`}>
          <Star className="h-4 w-4" style={{ color: n <= value ? "var(--dl-gold)" : "var(--dl-line-2)", fill: n <= value ? "var(--dl-gold)" : "none" }} />
        </button>
      ))}
    </span>
  );
}

function Learning() {
  const s = libraryStore.use();
  const [flip, setFlip] = useState(false);
  const [name, setName] = useState("");
  const [card, setCard] = useState({ q: "", a: "" });
  if (!s) return null;
  const L = s.learn;
  const setL = (fn: (l: typeof L) => typeof L) => libraryStore.update((x) => ({ ...x, learn: fn(x.learn) }));
  const d = (new Date().getDay() + 6) % 7;
  if (!L.name)
    return (
      <Panel>
        <PanelHead icon={Languages} tone="coral" title="Learning something?" sub="A language, an instrument, a course. Keep a daily streak and a few flashcards." />
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) setL((l) => ({ ...l, name: name.trim(), flag: name.trim().slice(0, 2).toUpperCase() }));
          }}
        >
          <input className="dl-input h-10 min-w-0 flex-1" placeholder="Spanish, guitar, SQL" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="dl-btn dl-btn-primary h-10" disabled={!name.trim()}>
            Start
          </button>
        </form>
      </Panel>
    );
  const c = L.cards.length ? L.cards[L.idx % L.cards.length] : null;
  const next = () => {
    setFlip(false);
    setL((l) => ({ ...l, idx: (l.idx + 1) % Math.max(1, l.cards.length), xp: l.xp + 5 }));
  };
  return (
    <Panel>
      <PanelHead
        icon={GraduationCap}
        tone="coral"
        title={L.name}
        sub={`Lesson ${L.lesson} · ${L.streak} day streak`}
        right={
          <span className="flex items-center gap-1 text-[13px] font-semibold" style={{ color: "var(--dl-coral)" }}>
            <Flame className="h-4 w-4" /> {L.streak}
          </span>
        }
      />
      <div className="mb-4 flex gap-1.5">
        {["M", "T", "W", "T", "F", "S", "S"].map((w, i) => (
          <span key={i} className="flex h-8 flex-1 items-center justify-center rounded-lg text-[11px] font-bold" style={{ background: L.week[i] ? TONE.coral.ink : i === d ? "var(--dl-coral-soft)" : "var(--dl-surface-2)", color: L.week[i] ? "#fff" : "var(--dl-ink-3)" }}>
            {w}
          </span>
        ))}
      </div>
      {c ? (
        <button onClick={() => setFlip((f) => !f)} className="relative min-h-[120px] w-full rounded-2xl bg-[var(--dl-surface-2)] p-4 text-left" style={{ perspective: 800 }}>
          <AnimatePresence mode="wait">
            <motion.div key={flip ? "a" : "q"} initial={{ rotateX: -80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: 80, opacity: 0 }} transition={{ duration: 0.25 }}>
              <p className="dl-eyebrow">{flip ? "Answer" : "Say it"}</p>
              <p className="dl-display mt-1 text-[22px] leading-tight">{flip ? c.a : c.q}</p>
              {!flip && c.hint && <p className="mt-2 text-[12px] text-[var(--dl-ink-3)]">hint: {c.hint}</p>}
            </motion.div>
          </AnimatePresence>
        </button>
      ) : (
        <Empty>Add a few cards to practise with.</Empty>
      )}
      <div className="mt-3 flex gap-2">
        {c && (
          <button className="dl-btn dl-btn-ghost flex-1" onClick={next}>
            Next card
          </button>
        )}
        <button
          className="dl-btn dl-btn-primary flex-1"
          disabled={L.doneToday}
          onClick={(e) => {
            burst(e.clientX, e.clientY, { count: 14, word: "Streak!" });
            setL((l) => ({ ...l, doneToday: true, streak: l.streak + 1, lesson: l.lesson + 1, xp: l.xp + 20, week: l.week.map((v, i) => (i === d ? true : v)) }));
          }}
        >
          {L.doneToday ? "Done today" : "I practised today"}
        </button>
      </div>
      <form
        className="mt-auto flex flex-wrap gap-2 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!card.q.trim() || !card.a.trim()) return;
          setL((l) => ({ ...l, cards: [...l.cards, { q: card.q.trim(), a: card.a.trim(), hint: "" }] }));
          setCard({ q: "", a: "" });
        }}
      >
        <input className="dl-input h-9 min-w-[120px] flex-1" placeholder="Front" value={card.q} onChange={(e) => setCard({ ...card, q: e.target.value })} />
        <input className="dl-input h-9 min-w-[120px] flex-1" placeholder="Back" value={card.a} onChange={(e) => setCard({ ...card, a: e.target.value })} />
        <button className="dl-btn dl-btn-ghost h-9" disabled={!card.q.trim() || !card.a.trim()}>
          Add card
        </button>
      </form>
    </Panel>
  );
}

export default function LibraryPage() {
  const s = libraryStore.use();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [page, setPageText] = useState("");
  if (!s) return null;
  const cur = bookById(s, s.currentId);
  const read = booksRead(s);
  const today = s.pagesLog[s.pagesLog.length - 1] ?? 0;
  const left = cur ? cur.pages - cur.page : 0;
  const finishOn = cur && s.pace ? (() => { const d = new Date(); d.setDate(d.getDate() + Math.ceil(left / s.pace)); return d; })() : null;
  const queue = s.queue.map((id) => bookById(s, id)).filter(Boolean) as Book[];
  const shelf = [...s.books].sort((a, b) => (a.status === b.status ? 0 : a.status === "read" ? -1 : 1));
  const opened = open ? bookById(s, open) : null;
  const weeksBack = Math.ceil(s.heat.length / 7);
  const heatMax = Math.max(1, ...s.heat);

  return (
    <div className="space-y-5 pb-6">
      <PageTitle
        eyebrow="Library"
        title={cur ? cur.title : "Your shelf"}
        sub={cur ? `Page ${cur.page} of ${cur.pages}. ${finishOn && left ? `At your pace you finish around ${finishOn.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.` : ""} Twenty pages in a day ticks the Read habit on Today.` : "Add the book you're reading and the ones waiting on the pile."}
        right={
          <button className="dl-btn dl-btn-primary h-9" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add a book
          </button>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead icon={BookOpen} tone="violet" title="Reading now" sub={cur ? cur.author : "Nothing open"} />
          {cur ? (
            <div className="flex flex-col gap-5 sm:flex-row">
              <motion.div whileHover={{ rotate: -2, y: -4 }}>
                <Cover b={cur} w={120} />
              </motion.div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="mb-1 flex items-center justify-between text-[13px]">
                  <span className="font-semibold">{Math.round((cur.page / cur.pages) * 100)}%</span>
                  <span className="tabular-nums text-[var(--dl-ink-3)]">{left} pages left</span>
                </div>
                <Meter pct={cur.page / cur.pages} tone="violet" height={8} />
                <div className="mt-4 flex flex-wrap gap-2">
                  {[5, 10, 20].map((n) => (
                    <button key={n} className="dl-btn dl-btn-ghost dl-btn-sm" onClick={(e) => (readPages(n), burst(e.clientX, e.clientY, { count: 8, word: today + n >= 20 && today < 20 ? "Read habit!" : undefined }))}>
                      +{n} pages
                    </button>
                  ))}
                  <form
                    className="flex gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(page);
                      if (!n) return;
                      readPages(n - cur.page);
                      setPageText("");
                    }}
                  >
                    <input className="dl-input h-[30px] w-24 px-2 text-[12.5px]" type="number" placeholder="On page" value={page} onChange={(e) => setPageText(e.target.value)} aria-label="Set page" />
                    <button className="dl-btn dl-btn-ghost dl-btn-sm">Set</button>
                  </form>
                </div>
                <textarea className="dl-input mt-4 text-[13px]" rows={3} placeholder="A line worth keeping, a thought, where you left off" value={cur.notes} onChange={(e) => patchBook(cur.id, { notes: e.target.value })} />
                <div className="mt-3 flex items-center gap-3">
                  <Stars value={cur.rating} onChange={(n) => patchBook(cur.id, { rating: n })} />
                  <button className="dl-btn dl-btn-primary dl-btn-sm ml-auto" onClick={(e) => (burst(e.clientX, e.clientY, { count: 20, word: "Finished!" }), finishCurrent())}>
                    I finished it
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <Empty>{queue.length ? "Pick the next one from the pile." : "Add a book to start."}</Empty>
          )}
        </Panel>

        <Panel>
          <PanelHead icon={BookMarked} tone="sun" title={`${read} of ${s.goal} books`} sub={`this year · you read about ${s.pace} pages a day`} right={<input className="dl-input h-8 w-16 px-2 text-[12.5px]" type="number" value={s.goal} onChange={(e) => libraryStore.update((x) => ({ ...x, goal: Number(e.target.value) || 1 }))} aria-label="Yearly goal" />} />
          <Meter pct={read / Math.max(1, s.goal)} tone="sun" height={8} className="mb-5" />
          <div className="mb-5 grid grid-cols-2 gap-3">
            <Metric label="Pages today" value={today} tone="violet" sub={today >= 20 ? "Read habit ticked" : `${20 - today} to tick Read`} />
            <Metric label="Last 14 days" value={s.pagesLog.reduce((a, b) => a + b, 0)} tone="blue" sub="pages" />
          </div>
          <Bars values={s.pagesLog} labels={s.pagesLog.map((_, i) => (i === s.pagesLog.length - 1 ? "Now" : i % 2 ? "" : `${s.pagesLog.length - 1 - i}`))} tone="violet" highlight={s.pagesLog.length - 1} unit=" pages" />
        </Panel>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead icon={BookMarked} tone="blue" title="Up next" sub={`${queue.length} on the pile`} />
          <div className="divide-y divide-[var(--dl-line)]">
            {queue.map((b, i) => (
              <div key={b.id} className="flex items-center gap-3 py-2.5">
                <Cover b={b} w={36} />
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(b.id)}>
                  <p className="truncate text-[14px] font-semibold">{b.title}</p>
                  <p className="truncate text-[12px] text-[var(--dl-ink-3)]">
                    {b.author} · {b.pages} pages
                  </p>
                </button>
                {i > 0 && (
                  <button aria-label="Move up" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-primary)]" onClick={() => libraryStore.update((x) => {
                    const q = [...x.queue];
                    [q[i - 1], q[i]] = [q[i], q[i - 1]];
                    return { ...x, queue: q };
                  })}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                )}
                <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => startReading(b.id)}>
                  Read now
                </button>
              </div>
            ))}
          </div>
          {!queue.length && <Empty>Books you want to read go here.</Empty>}
        </Panel>
        <Learning />
      </div>

      <Panel>
        <PanelHead icon={BookOpen} tone="green" title="The shelf" sub={`${s.books.length} books · tap a spine`} />
        <div className="dl-hscroll -mx-2 overflow-x-auto px-2 pb-2">
          <div className="flex min-h-[170px] items-end gap-1.5 border-b-[6px] pb-0.5" style={{ borderColor: "var(--dl-line-2)" }}>
            {shelf.map((b) => (
              <motion.button
                key={b.id}
                whileHover={{ y: -10 }}
                onClick={() => setOpen(b.id)}
                title={`${b.title}, ${b.author}`}
                className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-t-md rounded-b-sm text-white"
                style={{ width: b.w, height: 80 + b.h * 80, background: TONE[b.tone].bg, opacity: b.status === "want" ? 0.55 : 1 }}
              >
                <span className="dl-display -rotate-90 whitespace-nowrap text-[13px]" style={{ maxWidth: 70 + b.h * 80 }}>
                  {b.title.length > 18 ? b.title.slice(0, 17) + "…" : b.title}
                </span>
                {b.status === "reading" && <span className="absolute top-1 h-2 w-2 rounded-full bg-white" />}
              </motion.button>
            ))}
          </div>
        </div>
        <Eyebrow className="mt-6">Every day, the last 12 weeks</Eyebrow>
        <div className="dl-hscroll overflow-x-auto pb-1">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
            {s.heat.map((v, i) => (
              <span key={i} title={`${v} pages`} className="h-3 w-3 rounded-[3px]" style={{ background: v ? TONE.green.ink : "var(--dl-track)", opacity: v ? 0.25 + 0.75 * (v / heatMax) : 1 }} />
            ))}
          </div>
        </div>
        <p className="mt-2 text-[11.5px] text-[var(--dl-ink-3)]">{s.heat.filter(Boolean).length} reading days out of {weeksBack * 7}.</p>
      </Panel>

      <BookSheet book={opened} onClose={() => setOpen(null)} />
      <AddBook open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function BookSheet({ book, onClose }: { book: Book | null; onClose: () => void }) {
  return (
    <Sheet open={!!book} title={book?.title ?? ""} onClose={onClose}>
      {book && (
        <div className="space-y-4">
          <div className="flex gap-4">
            <Cover b={book} w={90} />
            <div className="min-w-0 flex-1 space-y-2 text-[13.5px]">
              <p className="text-[var(--dl-ink-2)]">
                {book.author} · {book.pages} pages
              </p>
              {book.finished && <p className="text-[var(--dl-ink-3)]">Finished {book.finished}</p>}
              <Stars value={book.rating} onChange={(n) => patchBook(book.id, { rating: n })} />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(["reading", "want", "read"] as BookStatus[]).map((st) => (
                  <button key={st} className="dl-chip h-8 px-3" style={{ background: book.status === st ? "var(--dl-ink)" : "var(--dl-surface-2)", color: book.status === st ? "#fff" : "var(--dl-ink-2)" }} onClick={() => setStatus(book.id, st)}>
                    {st === "reading" ? "Reading" : st === "want" ? "Want to read" : "Read"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <textarea className="dl-input text-[13px]" rows={4} placeholder="Notes" value={book.notes} onChange={(e) => patchBook(book.id, { notes: e.target.value })} />
          <button
            className="dl-btn dl-btn-ghost"
            onClick={() => {
              if (!confirm(`Remove “${book.title}” from the shelf?`)) return;
              libraryStore.update((x) => ({ ...x, books: x.books.filter((b) => b.id !== book.id), queue: x.queue.filter((q) => q !== book.id), currentId: x.currentId === book.id ? null : x.currentId }));
              onClose();
            }}
          >
            <Trash2 className="h-4 w-4" /> Remove
          </button>
        </div>
      )}
    </Sheet>
  );
}

function AddBook({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ title: "", author: "", pages: "", status: "want" as BookStatus, tone: "blue" as Tone, motif: "leaf" as Motif });
  return (
    <Sheet open={open} title="Add a book" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.title.trim()) return;
          const id = uid();
          const pages = Number(f.pages) || 250;
          const b: Book = { id, title: f.title.trim(), author: f.author.trim(), pages, page: f.status === "read" ? pages : 0, status: "want", tone: f.tone, motif: f.motif, rating: 0, notes: "", h: 0.6 + Math.random() * 0.4, w: 36 + Math.round(Math.min(24, pages / 20)) };
          libraryStore.update((x) => ({ ...x, books: [...x.books, b], queue: [...x.queue, id] }));
          if (f.status !== "want") setStatus(id, f.status);
          setF({ ...f, title: "", author: "", pages: "" });
          onClose();
        }}
      >
        <Field label="Title">
          <input autoFocus className="dl-input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Author">
            <input className="dl-input" value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} />
          </Field>
          <Field label="Pages">
            <input className="dl-input" type="number" value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value })} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["want", "reading", "read"] as BookStatus[]).map((st) => (
            <button key={st} type="button" className="dl-chip h-8 px-3" style={{ background: f.status === st ? "var(--dl-ink)" : "var(--dl-surface-2)", color: f.status === st ? "#fff" : "var(--dl-ink-2)" }} onClick={() => setF({ ...f, status: st })}>
              {st === "reading" ? "Reading now" : st === "want" ? "Want to read" : "Already read"}
            </button>
          ))}
        </div>
        <Field label="Cover">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {(Object.keys(MOTIF) as Motif[]).map((m) => (
              <button key={m} type="button" onClick={() => setF({ ...f, motif: m })} className="flex h-9 w-9 items-center justify-center rounded-xl text-[17px]" style={{ background: f.motif === m ? "var(--dl-primary-soft)" : "var(--dl-surface-2)" }}>
                {MOTIF[m]}
              </button>
            ))}
          </div>
          <ToneRow value={f.tone} onChange={(tone) => setF({ ...f, tone })} />
        </Field>
        <button className="dl-btn dl-btn-primary w-full" disabled={!f.title.trim()}>
          Put it on the shelf
        </button>
      </form>
    </Sheet>
  );
}
