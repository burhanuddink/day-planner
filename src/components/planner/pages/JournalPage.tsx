"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Flame, Grid3x3, Heart, LineChart, NotebookPen, Plus, Search, Smile, Timer, Trash2 } from "lucide-react";
import { Eyebrow, Metric, Panel, PanelHead } from "../ui";
import { uid, update as updateDay, useDay } from "../store";
import { burst } from "../motion";
import { MOOD_COLOR, MOOD_SOFT, MOOD_WORDS, iso, journalStore, journalSummary } from "../data/journal";
import { Bars, Empty, Field, PageTitle, Sheet, niceDate } from "./kit";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function JournalPage() {
  const j = journalStore.use();
  const day = useDay();
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const now = new Date();
  const key = iso(now);

  if (!j || !day) return null;
  const moodOf = (k: string) => (k === key ? day.mood ?? j.days[k]?.mood : j.days[k]?.mood);
  const last30 = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - 29 + i);
    return { d, m: moodOf(iso(d)) ?? null };
  });
  const sum = journalSummary(j, now);
  const grat = j.days[key]?.grat ?? [];
  const lines = [0, 1, 2].map((i) => grat[i] ?? "");
  const setLine = (i: number, v: string) =>
    journalStore.update((s) => {
      const g = [0, 1, 2].map((k) => (k === i ? v : s.days[key]?.grat[k] ?? ""));
      return { ...s, days: { ...s.days, [key]: { mood: s.days[key]?.mood ?? day.mood ?? 3, grat: g } } };
    });
  const setMood = (m: number) => {
    updateDay((s) => ({ ...s, mood: m }));
    journalStore.update((s) => ({ ...s, days: { ...s.days, [key]: { grat: s.days[key]?.grat ?? [], mood: m } } }));
  };

  const tags = Array.from(new Set(j.entries.flatMap((e) => e.tags)));
  const entries = j.entries
    .filter((e) => (!tag || e.tags.includes(tag)) && (!q || `${e.title} ${e.text}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date));

  // mood by weekday, all saved days this year
  const byWd = [0, 0, 0, 0, 0, 0, 0].map(() => ({ n: 0, t: 0 }));
  Object.entries(j.days).forEach(([k, v]) => {
    if (!k.startsWith(String(now.getFullYear()))) return;
    const w = (new Date(k + "T00:00:00").getDay() + 6) % 7;
    byWd[w].n++;
    byWd[w].t += v.mood;
  });
  const wdAvg = byWd.map((x) => (x.n ? Math.round((x.t / x.n) * 10) / 10 : 0));
  const best = wdAvg.indexOf(Math.max(...wdAvg));

  const todayIdx = (now.getDay() + 6) % 7;
  const focus = j.focusWeek.map((v, i) => (i === todayIdx ? day.focus.done : i > todayIdx ? 0 : v));

  // chart geometry
  const W = 600;
  const H = 150;
  const pts = last30.map((p, i) => (p.m ? { x: (i / 29) * W, y: H - ((p.m - 1) / 4) * (H - 20) - 10, m: p.m } : null));
  const path = pts.reduce((acc, p, i) => (p ? acc + `${acc && pts[i - 1] ? " L" : " M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}` : acc), "");
  const avg30 = last30.filter((p) => p.m).reduce((a, p) => a + (p.m ?? 0), 0) / Math.max(1, last30.filter((p) => p.m).length);
  const years = Array.from(new Set([now.getFullYear(), ...Object.keys(j.days).map((k) => Number(k.slice(0, 4)))])).sort();

  return (
    <div className="space-y-5 pb-6">
      <PageTitle
        eyebrow="Journal"
        title="Three good things"
        sub="A mood and three lines a day. Over months it turns into a picture of your year."
        right={
          <button className="dl-btn dl-btn-primary h-9" onClick={() => setWriting(true)}>
            <Plus className="h-4 w-4" /> Write an entry
          </button>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead icon={Heart} tone="pink" title="Today I'm grateful for" sub={sum.streak ? `${sum.streak} day streak` : "Start a streak today"} right={<span className="flex items-center gap-1 text-[13px] font-semibold text-[var(--dl-coral)]"><Flame className="h-4 w-4" /> {sum.streak}</span>} />
          <div className="space-y-2.5">
            {lines.map((l, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="dl-display w-6 text-[26px] leading-none text-[var(--dl-ink-3)]">{i + 1}</span>
                <input
                  className="dl-input h-11"
                  placeholder={["Something small that went right", "Someone who made the day better", "Anything at all"][i]}
                  value={l}
                  onChange={(e) => setLine(i, e.target.value)}
                  onBlur={(e) => e.target.value.trim() && i === 2 && burst(e.target.getBoundingClientRect().right - 20, e.target.getBoundingClientRect().top, { count: 10 })}
                />
              </div>
            ))}
          </div>
          <Eyebrow className="mt-6">Mood today</Eyebrow>
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-[var(--dl-surface-2)] p-1" role="radiogroup" aria-label="Mood today">
            {MOOD_WORDS.map((w, i) => {
              const on = (day.mood ?? 0) === i + 1;
              return (
                <button key={w} role="radio" aria-checked={on} onClick={() => setMood(i + 1)} className="relative flex h-11 items-center justify-center rounded-xl text-[12px] font-semibold" style={{ color: on ? "var(--dl-ink)" : "var(--dl-ink-3)" }}>
                  {on && <motion.span layoutId="jr-mood" className="absolute inset-0 rounded-xl bg-white shadow-sm" />}
                  <span className="relative flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: MOOD_COLOR[i] }} />
                    {w}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-auto pt-4 text-[11.5px] text-[var(--dl-ink-3)]">Writing a line ticks the Journal habit on Today. The mood is the same one you pick on Today.</p>
        </Panel>

        <Panel>
          <PanelHead icon={LineChart} tone="blue" title="Mood, last 30 days" sub={avg30 ? `Average ${avg30.toFixed(1)}, ${MOOD_WORDS[Math.round(avg30) - 1].toLowerCase()}` : "Pick a mood to start the line"} />
          <svg viewBox={`0 -4 ${W} ${H + 8}`} className="h-auto w-full" role="img" aria-label="Mood over the last 30 days">
            {[1, 2, 3, 4, 5].map((m) => (
              <line key={m} x1="0" x2={W} y1={H - ((m - 1) / 4) * (H - 20) - 10} y2={H - ((m - 1) / 4) * (H - 20) - 10} stroke="var(--dl-line)" strokeDasharray="3 5" />
            ))}
            <motion.path d={path} fill="none" stroke="var(--dl-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
            {pts.map((p, i) => p && <circle key={i} cx={p.x} cy={p.y} r={i === 29 ? 6 : 3.5} fill={MOOD_COLOR[p.m - 1]} stroke="var(--dl-surface)" strokeWidth="1.5" />)}
          </svg>
          <div className="mt-1 flex justify-between text-[11px] text-[var(--dl-ink-3)]">
            <span>{niceDate(iso(last30[0].d), { day: "numeric", month: "short" })}</span>
            <span>Today</span>
          </div>
          <Eyebrow className="mt-6">By weekday this year</Eyebrow>
          <Bars values={wdAvg} labels={WD} tone="pink" max={5} highlight={best} />
        </Panel>
      </div>

      <Panel>
        <PanelHead
          icon={Grid3x3}
          tone="green"
          title={`${year} in pixels`}
          sub="One square a day, coloured by mood"
          right={
            years.length > 1 && (
              <select className="dl-input dl-select h-8 w-[88px] text-[12.5px]" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            )
          }
        />
        <div className="dl-hscroll overflow-x-auto pb-1">
          <div className="grid w-max gap-[3px]" style={{ gridTemplateColumns: `18px repeat(31, 16px)` }}>
            <span />
            {Array.from({ length: 31 }, (_, i) => (
              <span key={i} className="text-center text-[9px] text-[var(--dl-ink-3)]">
                {(i + 1) % 5 === 0 || i === 0 ? i + 1 : ""}
              </span>
            ))}
            {MONTHS.map((mLabel, m) => (
              <Row key={m} label={mLabel} year={year} month={m} moodOf={moodOf} todayKey={key} />
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          {MOOD_WORDS.map((w, i) => (
            <span key={w} className="flex items-center gap-1.5 text-[11.5px] text-[var(--dl-ink-2)]">
              <span className="h-3 w-3 rounded-[3px]" style={{ background: MOOD_COLOR[i] }} />
              {w}
            </span>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead icon={NotebookPen} tone="violet" title="Entries" sub={`${j.entries.length} written`} />
          <div className="mb-3 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--dl-ink-3)]" />
              <input className="dl-input h-10 pl-9" placeholder="Search your journal" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {!!tags.length && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <button key={t} className="dl-chip h-7 px-2.5" style={{ background: tag === t ? "var(--dl-ink)" : "var(--dl-surface-2)", color: tag === t ? "#fff" : "var(--dl-ink-2)" }} onClick={() => setTag(tag === t ? null : t)}>
                  #{t}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-2.5">
            {entries.map((e) => (
              <div key={e.id} className="group rounded-2xl p-3.5" style={{ background: MOOD_SOFT[e.mood - 1] }}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold" style={{ color: MOOD_COLOR[e.mood - 1] }}>
                      {niceDate(e.date, { weekday: "long", day: "numeric", month: "long" })} · {MOOD_WORDS[e.mood - 1]}
                    </p>
                    <p className="dl-display mt-0.5 text-[21px] leading-tight text-[#0e1530]">{e.title}</p>
                  </div>
                  <button aria-label="Delete entry" className="text-[#8a91ab] opacity-0 group-hover:opacity-100 hover:text-[var(--dl-coral)]" onClick={() => confirm(`Delete “${e.title}”?`) && journalStore.update((s) => ({ ...s, entries: s.entries.filter((x) => x.id !== e.id) }))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-[13.5px] whitespace-pre-line text-[#4a5272]">{e.text}</p>
                {!!e.tags.length && <p className="mt-2 text-[11.5px] text-[#8a91ab]">{e.tags.map((t) => `#${t}`).join("  ")}</p>}
              </div>
            ))}
          </div>
          {!entries.length && <Empty>{q || tag ? "Nothing matches." : "Your first entry will sit here."}</Empty>}
        </Panel>

        <Panel>
          <PanelHead icon={Timer} tone="green" title="Focus this week" sub={`${focus.reduce((a, b) => a + b, 0)} sessions of ${day.focus.length} minutes`} />
          <Bars values={focus} labels={WD} tone="green" highlight={todayIdx} unit=" sessions" />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Metric label="Days logged this year" value={Object.keys(j.days).filter((k) => k.startsWith(String(now.getFullYear()))).length} tone="blue" />
            <Metric label="Best day of the week" value={wdAvg[best] ? WD[best] : "?"} tone="pink" sub={wdAvg[best] ? `average ${wdAvg[best]}` : ""} />
          </div>
          <div className="mt-auto pt-5">
            <Eyebrow>
              <span className="inline-flex items-center gap-1.5">
                <Smile className="h-3.5 w-3.5" /> A line from the past
              </span>
            </Eyebrow>
            <PastLine />
          </div>
        </Panel>
      </div>

      <EntrySheet open={writing} onClose={() => setWriting(false)} defaultMood={day.mood ?? 3} />
    </div>
  );
}

function Row({ label, year, month, moodOf, todayKey }: { label: string; year: number; month: number; moodOf: (k: string) => number | null | undefined; todayKey: string }) {
  const days = new Date(year, month + 1, 0).getDate();
  return (
    <>
      <span className="text-[10px] leading-4 font-semibold text-[var(--dl-ink-3)]">{label}</span>
      {Array.from({ length: 31 }, (_, d) => {
        if (d >= days) return <span key={d} />;
        const k = `${year}-${String(month + 1).padStart(2, "0")}-${String(d + 1).padStart(2, "0")}`;
        const m = moodOf(k);
        return <span key={d} title={`${k}${m ? `: ${MOOD_WORDS[m - 1]}` : ""}`} className="h-4 w-4 rounded-[3px]" style={{ background: m ? MOOD_COLOR[m - 1] : "var(--dl-track)", outline: k === todayKey ? "2px solid var(--dl-ink)" : "none", outlineOffset: 1 }} />;
      })}
    </>
  );
}

function PastLine() {
  const j = journalStore.use();
  const [n, setN] = useState(0);
  if (!j) return null;
  const all = Object.entries(j.days).flatMap(([k, v]) => v.grat.filter((g) => g.trim()).map((g) => ({ k, g })));
  if (!all.length) return <p className="text-[13px] text-[var(--dl-ink-3)]">Lines you write come back here on slow days.</p>;
  const pick = all[(n * 7919 + all.length * 31) % all.length];
  return (
    <button className="w-full rounded-2xl bg-[var(--dl-surface-2)] p-3.5 text-left" onClick={() => setN((x) => x + 1)} title="Tap for another">
      <p className="dl-display text-[20px] leading-tight">“{pick.g}”</p>
      <p className="mt-1 text-[11.5px] text-[var(--dl-ink-3)]">{niceDate(pick.k, { day: "numeric", month: "long", year: "numeric" })} · tap for another</p>
    </button>
  );
}

function EntrySheet({ open, onClose, defaultMood }: { open: boolean; onClose: () => void; defaultMood: number }) {
  const [f, setF] = useState({ title: "", text: "", tags: "", mood: defaultMood, date: iso(new Date()) });
  return (
    <Sheet open={open} title="New entry" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.title.trim() && !f.text.trim()) return;
          journalStore.update((s) => ({
            ...s,
            entries: [{ id: uid(), date: f.date, title: f.title.trim() || "Untitled", text: f.text.trim(), mood: f.mood, tags: f.tags.split(/[ ,#]+/).map((t) => t.trim().toLowerCase()).filter(Boolean) }, ...s.entries],
          }));
          setF({ title: "", text: "", tags: "", mood: defaultMood, date: iso(new Date()) });
          onClose();
        }}
      >
        <Field label="Title">
          <input autoFocus className="dl-input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="What today was about" />
        </Field>
        <Field label="Write">
          <textarea className="dl-input" rows={6} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Day">
            <input type="date" className="dl-input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Tags">
            <input className="dl-input" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="work, family" />
          </Field>
        </div>
        <div className="flex gap-1">
          {MOOD_WORDS.map((w, i) => (
            <button key={w} type="button" onClick={() => setF({ ...f, mood: i + 1 })} className="dl-chip h-8 flex-1 justify-center" style={{ background: f.mood === i + 1 ? MOOD_COLOR[i] : MOOD_SOFT[i], color: f.mood === i + 1 ? "#fff" : MOOD_COLOR[i] }}>
              {w}
            </button>
          ))}
        </div>
        <button className="dl-btn dl-btn-primary w-full" disabled={!f.title.trim() && !f.text.trim()}>
          Save entry
        </button>
      </form>
    </Sheet>
  );
}
