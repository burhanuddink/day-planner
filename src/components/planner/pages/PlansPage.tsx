"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarRange, Flag, Luggage, Mountain, Plus, Sparkles, Trash2, Trophy } from "lucide-react";
import { Eyebrow, Meter, Panel, PanelHead } from "../ui";
import { TONE, uid, useDay, type Tone } from "../store";
import { burst } from "../motion";
import { GOAL_DUE, GOAL_HABITS, daysUntil, goalPct, plansStore, type Goal, type Trip } from "../data/plans";
import { moneyStore } from "../data/money";
import { reviewStore } from "../data/review";
import { weeklyReview } from "../WeeklyReview";
import { Bars, Check2, Empty, Field, PageTitle, Sheet, ToneRow, inDays, niceDate } from "./kit";

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

const patchGoal = (id: string, fn: (g: Goal) => Goal) => plansStore.update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? fn(g) : g)) }));
const patchTrip = (id: string, fn: (t: Trip) => Trip) => plansStore.update((s) => ({ ...s, trips: s.trips.map((t) => (t.id === id ? fn(t) : t)) }));

/** Goals climb a mountain: the further along, the higher the flag. */
function MountainScene({ goals, picked, onPick }: { goals: Goal[]; picked: string | null; onPick: (id: string) => void }) {
  const W = 760;
  const H = 300;
  // a path from the bottom left to the summit
  const at = (p: number, i: number) => {
    const x = 70 + p * (W / 2 - 70) + (i % 2 ? 26 : -10);
    const y = H - 30 - p * (H - 80);
    return { x, y };
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Goals as flags up a mountain">
      <defs>
        <linearGradient id="pl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dl-dawn)" />
          <stop offset="1" stopColor="var(--dl-surface)" />
        </linearGradient>
        <linearGradient id="pl-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c8bd6" />
          <stop offset="1" stopColor="#3451e8" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} rx="18" fill="url(#pl-sky)" />
      <path d={`M0 ${H} L150 140 L230 190 L${W / 2} 40 L520 170 L600 120 L${W} ${H} Z`} fill="var(--dl-hill)" opacity="0.6" />
      <path d={`M40 ${H} L${W / 2} 50 L${W - 60} ${H} Z`} fill="url(#pl-rock)" opacity="0.9" />
      <path d={`M${W / 2 - 46} 112 L${W / 2} 50 L${W / 2 + 46} 112 L${W / 2 + 18} 100 L${W / 2} 118 L${W / 2 - 20} 98 Z`} fill="#fff" opacity="0.95" />
      <path d={`M70 ${H - 30} Q 200 220 260 190 T ${W / 2} 60`} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="4 7" opacity="0.8" />
      <circle cx="640" cy="60" r="24" fill="var(--dl-gold)" opacity="0.9" />
      {goals.map((g, i) => {
        const p = goalPct(g);
        const { x, y } = at(p, i);
        const on = picked === g.id;
        return (
          <g key={g.id} transform={`translate(${x} ${y})`} onClick={() => onPick(g.id)} style={{ cursor: "pointer" }}>
            <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.12, type: "spring", stiffness: 180, damping: 16 }}>
              <line x1="0" y1="0" x2="0" y2="-40" stroke="var(--dl-ink)" strokeWidth="2" />
              <path d="M0 -40 L34 -32 L0 -24 Z" fill={TONE[g.tone].ink} className="dl-sway" />
              <rect x="-4" y="-2" width="8" height="4" rx="2" fill="var(--dl-ink)" />
              <rect x={6} y={-22} rx="9" height="18" width={Math.max(60, (g.short ?? g.name).length * 6.6 + 34)} fill={on ? "var(--dl-ink)" : "#fff"} stroke={TONE[g.tone].ink} strokeWidth="1.5" />
              <text x={14} y={-9} fontSize="11" fontWeight="700" fill={on ? "#fff" : "var(--dl-ink)"} fontFamily="var(--font-dl)">
                {g.short ?? g.name} {Math.round(p * 100)}%
              </text>
            </motion.g>
          </g>
        );
      })}
    </svg>
  );
}

function GoalCard({ g }: { g: Goal }) {
  const day = useDay();
  const jars = moneyStore.use();
  const [text, setText] = useState("");
  const due = g.due ?? GOAL_DUE[g.id];
  const habitIds = g.habits ?? GOAL_HABITS[g.id] ?? [];
  const habits = day?.habits.filter((h) => habitIds.includes(h.id)) ?? [];
  const jar = g.jar ? jars?.jars.find((j) => j.id === g.jar) : undefined;
  const pct = goalPct(g);
  const tick = (id: string) => {
    const m = g.milestones.find((x) => x.id === id);
    if (!m) return;
    if (!m.done) burst(innerWidth / 2, innerHeight / 2, { count: 12 });
    const mon = new Date().getMonth();
    plansStore.update((s) => ({
      ...s,
      monthly: s.monthly.map((v, i) => (i === mon ? Math.max(0, v + (m.done ? -1 : 1)) : v)),
      goals: s.goals.map((x) => (x.id === g.id ? { ...x, milestones: x.milestones.map((y) => (y.id === id ? { ...y, done: !y.done } : y)) } : x)),
    }));
  };
  return (
    <Panel>
      <PanelHead
        icon={Flag}
        tone={g.tone}
        title={g.name}
        sub={g.why}
        right={
          <button
            aria-label="Delete goal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dl-ink-3)] hover:bg-[var(--dl-surface-2)]"
            onClick={() => confirm(`Delete the goal “${g.name}”?`) && plansStore.update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }))}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        }
      />
      <div className="mb-4 flex items-center gap-3">
        <Meter pct={pct} tone={g.tone} className="flex-1" height={8} />
        <span className="text-[13px] font-semibold tabular-nums">{Math.round(pct * 100)}%</span>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {due && <span className="dl-chip dl-chip-grey">Due {niceDate(due, { day: "numeric", month: "short", year: "numeric" })}, {inDays(daysUntil(due))}</span>}
        {jar && <span className="dl-chip dl-chip-sky">{jar.emoji} jar: {Math.round((jar.saved / jar.goal) * 100)}% saved</span>}
        {habits.map((h) => (
          <span key={h.id} className="dl-chip" style={{ background: TONE[h.tone].soft, color: TONE[h.tone].ink }}>
            Habit: {h.name} · {h.streak}d
          </span>
        ))}
      </div>
      <Eyebrow>Milestones</Eyebrow>
      <div className="divide-y divide-[var(--dl-line)]">
        {g.milestones.map((m) => {
          const auto = !!g.jar && /Reach \d+%/.test(m.title);
          return (
            <div key={m.id} className="dl-row flex items-center gap-3 py-2">
              <Check2 on={m.done} label={m.title} onClick={() => !auto && tick(m.id)} />
              <span className="min-w-0 flex-1 truncate text-[14px]" style={{ textDecoration: m.done ? "line-through" : undefined, color: m.done ? "var(--dl-ink-3)" : undefined }}>
                {m.title}
              </span>
              {auto ? (
                <span className="text-[11px] text-[var(--dl-ink-3)]">from Money</span>
              ) : (
                <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => patchGoal(g.id, (x) => ({ ...x, milestones: x.milestones.filter((y) => y.id !== m.id) }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          patchGoal(g.id, (x) => ({ ...x, milestones: [...x.milestones, { id: uid(), title: text.trim(), done: false }] }));
          setText("");
        }}
      >
        <input className="dl-input h-10 min-w-0 flex-1" placeholder="Add a step" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="dl-btn dl-btn-ghost h-10" disabled={!text.trim()}>
          Add
        </button>
      </form>
    </Panel>
  );
}

function Postcard({ t, onOpen }: { t: Trip; onOpen: () => void }) {
  const d = daysUntil(t.date);
  const done = t.list.filter((x) => x.done).length;
  const art = t.scene === "beach" ? "🏝️" : t.scene === "race" ? "🏁" : "🏙️";
  return (
    <motion.button whileHover={{ y: -4, rotate: -0.6 }} onClick={onOpen} className="dl-card relative flex min-h-[188px] flex-col overflow-hidden text-left">
      <div className="relative h-[92px] overflow-hidden p-4 text-white" style={{ background: TONE[t.tone].bg }}>
        <span className="absolute -right-3 -bottom-4 text-[72px] leading-none opacity-90" aria-hidden>
          {art}
        </span>
        <span className="absolute top-3 right-3 rotate-6 rounded-md border-2 border-dashed border-white/70 px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase">Post</span>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-white/85 uppercase">{d >= 0 ? (d === 0 ? "Today" : `${d} days to go`) : "Been"}</p>
        <p className="dl-display mt-1 text-[24px] leading-none">{t.name}</p>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[13px] text-[var(--dl-ink-2)]">
          {t.place} · {niceDate(t.date, { day: "numeric", month: "short" })}
        </p>
        <div className="mt-auto pt-3">
          <div className="mb-1 flex justify-between text-[11.5px] text-[var(--dl-ink-3)]">
            <span>Packing and prep</span>
            <span className="tabular-nums">
              {done}/{t.list.length}
            </span>
          </div>
          <Meter pct={done / Math.max(1, t.list.length)} tone={t.tone} />
        </div>
      </div>
    </motion.button>
  );
}

export default function PlansPage() {
  const s = plansStore.use();
  const reviews = reviewStore.use();
  const [picked, setPicked] = useState<string | null>(null);
  const [newGoal, setNewGoal] = useState(false);
  const [trip, setTrip] = useState<string | "new" | null>(null);
  const [weekText, setWeekText] = useState("");
  const [weekDay, setWeekDay] = useState((new Date().getDay() + 6) % 7);
  if (!s || !reviews) return null;
  const goal = s.goals.find((g) => g.id === picked) ?? s.goals[0];
  const all = s.goals.flatMap((g) => g.milestones);
  const today = (new Date().getDay() + 6) % 7;
  const openTrip = s.trips.find((t) => t.id === trip);
  const lastReview = reviews.reviews[reviews.reviews.length - 1];

  return (
    <div className="space-y-5 pb-6">
      <PageTitle
        eyebrow="Plans"
        title="The year, one climb at a time"
        sub="Each goal is a flag. Tick a step and its flag climbs. Trips sit on postcards with their own packing lists."
        right={
          <>
            <button className="dl-btn dl-btn-ghost h-9" onClick={() => weeklyReview.open()}>
              <Sparkles className="h-4 w-4" /> Weekly review
            </button>
            <button className="dl-btn dl-btn-primary h-9" onClick={() => setNewGoal(true)}>
              <Plus className="h-4 w-4" /> New goal
            </button>
          </>
        }
      />

      <Panel pad={false} className="overflow-hidden">
        <div className="p-3 sm:p-4">
          {s.goals.length ? <MountainScene goals={s.goals} picked={goal?.id ?? null} onPick={setPicked} /> : <Empty>Add your first goal and its flag goes on the mountain.</Empty>}
        </div>
        <div className="grid grid-cols-3 border-t" style={{ borderColor: "var(--dl-line)" }}>
          {[
            { k: "Goals", v: s.goals.length },
            { k: "Steps done", v: `${all.filter((m) => m.done).length}/${all.length}` },
            { k: "Next trip", v: s.trips.filter((t) => daysUntil(t.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0] ? `${daysUntil(s.trips.filter((t) => daysUntil(t.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0].date)}d` : "None" },
          ].map((x) => (
            <div key={x.k} className="p-4 text-center">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--dl-ink-3)] uppercase">{x.k}</p>
              <p className="dl-display mt-1 text-[28px] leading-none">{x.v}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {goal ? <GoalCard key={goal.id} g={goal} /> : <Panel><PanelHead icon={Flag} tone="green" title="No goals yet" sub="What would make this year a good one?" /><button className="dl-btn dl-btn-primary" onClick={() => setNewGoal(true)}>Add a goal</button></Panel>}
        <Panel>
          <PanelHead icon={Trophy} tone="sun" title="Steps ticked by month" sub={`${s.monthly.reduce((a, b) => a + b, 0)} this year`} />
          <Bars values={s.monthly} labels={MONTHS} tone="sun" highlight={new Date().getMonth()} />
          <Eyebrow className="mt-6">All goals</Eyebrow>
          <div className="space-y-2.5">
            {s.goals.map((g) => (
              <button key={g.id} onClick={() => setPicked(g.id)} className="flex w-full items-center gap-3 text-left">
                <span className="w-24 truncate text-[13px] font-semibold sm:w-32">{g.short ?? g.name}</span>
                <Meter pct={goalPct(g)} tone={g.tone} className="flex-1" />
                <span className="w-9 text-right text-[12px] tabular-nums text-[var(--dl-ink-3)]">{Math.round(goalPct(g) * 100)}%</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="dl-display text-[28px]">Trips and big days</h2>
          <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setTrip("new")}>
            <Plus className="h-3.5 w-3.5" /> Add a trip
          </button>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[...s.trips].sort((a, b) => a.date.localeCompare(b.date)).map((t) => (
            <Postcard key={t.id} t={t} onOpen={() => setTrip(t.id)} />
          ))}
          {!s.trips.length && <Empty>No trips yet. Add one and it shows on the Calendar too.</Empty>}
        </div>
      </div>

      <Panel>
        <PanelHead icon={CalendarRange} tone="violet" title="This week" sub="Drag a card to another day, or pick a day and add." />
        <form
          className="mb-4 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!weekText.trim()) return;
            const tones: Tone[] = ["blue", "violet", "green", "coral", "sun", "pink"];
            plansStore.update((x) => ({ ...x, week: [...x.week, { id: uid(), title: weekText.trim(), day: weekDay, tone: tones[x.week.length % tones.length] }] }));
            setWeekText("");
          }}
        >
          <input className="dl-input h-10 min-w-0 flex-1" placeholder="Plan something this week" value={weekText} onChange={(e) => setWeekText(e.target.value)} />
          <select className="dl-input dl-select h-10 w-[92px]" value={weekDay} onChange={(e) => setWeekDay(Number(e.target.value))} aria-label="Day">
            {WD.map((w, i) => (
              <option key={w} value={i}>
                {w}
              </option>
            ))}
          </select>
          <button className="dl-btn dl-btn-ghost h-10" disabled={!weekText.trim()}>
            Add
          </button>
        </form>
        <div className="dl-hscroll -mx-2 overflow-x-auto px-2 pb-2">
          <div className="grid min-w-[760px] grid-cols-7 gap-2">
            {WD.map((w, i) => (
              <div
                key={w}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("text/plain");
                  plansStore.update((x) => ({ ...x, week: x.week.map((it) => (it.id === id ? { ...it, day: i } : it)) }));
                }}
                className="flex min-h-[170px] flex-col gap-1.5 rounded-2xl p-2"
                style={{ background: i === today ? "var(--dl-primary-soft)" : "var(--dl-surface-2)" }}
              >
                <p className={`px-1 text-[11px] font-semibold tracking-[0.12em] uppercase ${i === today ? "text-[var(--dl-primary)]" : "text-[var(--dl-ink-3)]"}`}>{i === today ? "Today" : w}</p>
                <AnimatePresence initial={false}>
                  {s.week
                    .filter((it) => it.day === i)
                    .map((it) => (
                      <motion.div
                        key={it.id}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        draggable
                        onDragStart={(e) => (e as unknown as React.DragEvent).dataTransfer.setData("text/plain", it.id)}
                        className="group flex cursor-grab items-start gap-1 rounded-xl bg-white p-2 text-[12px] font-semibold shadow-sm"
                        style={{ borderLeft: `3px solid ${TONE[it.tone].ink}` }}
                      >
                        <span className="min-w-0 flex-1">{it.title}</span>
                        <select
                          aria-label="Move to day"
                          className="w-4 cursor-pointer appearance-none bg-transparent text-[10px] text-transparent opacity-0 group-hover:opacity-100"
                          value={it.day}
                          onChange={(e) => plansStore.update((x) => ({ ...x, week: x.week.map((y) => (y.id === it.id ? { ...y, day: Number(e.target.value) } : y)) }))}
                        >
                          {WD.map((d, k) => (
                            <option key={d} value={k}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <button aria-label="Remove" className="text-[var(--dl-ink-3)] opacity-60 hover:text-[var(--dl-coral)]" onClick={() => plansStore.update((x) => ({ ...x, week: x.week.filter((y) => y.id !== it.id) }))}>
                          ×
                        </button>
                      </motion.div>
                    ))}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHead icon={Mountain} tone="ink" title="Weekly review" sub={lastReview ? `Last one: week of ${niceDate(lastReview.week, { day: "numeric", month: "short" })}, word of the week “${lastReview.word}”` : "Five minutes on Sunday: what went well, what to change, next week's three."} right={<button className="dl-btn dl-btn-primary dl-btn-sm" onClick={() => weeklyReview.open()}>Start</button>} />
        {lastReview ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
              <p className="dl-eyebrow">Went well</p>
              <p className="mt-1 text-[13.5px]">{lastReview.wins || "Nothing written"}</p>
            </div>
            <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
              <p className="dl-eyebrow">Change</p>
              <p className="mt-1 text-[13.5px]">{lastReview.change || "Nothing written"}</p>
            </div>
            <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
              <p className="dl-eyebrow">Next week&apos;s three</p>
              <ol className="mt-1 list-decimal pl-4 text-[13.5px]">
                {lastReview.top.filter(Boolean).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </div>
          </div>
        ) : (
          <Empty>Your reviews collect here.</Empty>
        )}
      </Panel>

      <GoalSheet open={newGoal} onClose={() => setNewGoal(false)} onMade={setPicked} />
      <TripSheet trip={trip === "new" ? null : openTrip ?? null} isNew={trip === "new"} onClose={() => setTrip(null)} />
    </div>
  );
}

function GoalSheet({ open, onClose, onMade }: { open: boolean; onClose: () => void; onMade: (id: string) => void }) {
  const day = useDay();
  const money = moneyStore.use();
  const [name, setName] = useState("");
  const [short, setShort] = useState("");
  const [why, setWhy] = useState("");
  const [due, setDue] = useState("");
  const [tone, setTone] = useState<Tone>("green");
  const [steps, setSteps] = useState("");
  const [habits, setHabits] = useState<string[]>([]);
  const [jar, setJar] = useState("");
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = uid();
    const ms = steps
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((title) => ({ id: uid(), title, done: false }));
    const jarSteps = jar ? [25, 50, 75, 100].map((n) => ({ id: uid(), title: `Reach ${n}%`, done: false })) : [];
    plansStore.update((s) => ({ ...s, goals: [...s.goals, { id, name: name.trim(), short: short.trim() || undefined, why: why.trim(), tone, due: due || undefined, habits, jar: jar || undefined, milestones: [...ms, ...jarSteps] }] }));
    onMade(id);
    setName("");
    setShort("");
    setWhy("");
    setDue("");
    setSteps("");
    setHabits([]);
    setJar("");
    onClose();
  };
  return (
    <Sheet open={open} title="New goal" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Goal">
          <input autoFocus className="dl-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Run a half marathon" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Flag label">
            <input className="dl-input" value={short} onChange={(e) => setShort(e.target.value)} placeholder="Half marathon" />
          </Field>
          <Field label="By">
            <input type="date" className="dl-input" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>
        <Field label="Why it matters">
          <input className="dl-input" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Feel strong this year" />
        </Field>
        <Field label="Steps, one per line">
          <textarea className="dl-input" rows={4} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={"Run 5k\nRun 10k\nSign up"} />
        </Field>
        {!!day?.habits.length && (
          <Field label="Habits that feed it">
            <div className="flex flex-wrap gap-1.5">
              {day.habits.map((h) => {
                const on = habits.includes(h.id);
                return (
                  <button type="button" key={h.id} onClick={() => setHabits((x) => (on ? x.filter((y) => y !== h.id) : [...x, h.id]))} className="dl-chip h-8 px-3" style={{ background: on ? TONE[h.tone].ink : TONE[h.tone].soft, color: on ? "#fff" : TONE[h.tone].ink }}>
                    {h.name}
                  </button>
                );
              })}
            </div>
          </Field>
        )}
        {!!money?.jars.length && (
          <Field label="Track a savings jar (optional)">
            <select className="dl-input dl-select" value={jar} onChange={(e) => setJar(e.target.value)}>
              <option value="">No jar</option>
              {money.jars.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.emoji} {j.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Colour">
          <ToneRow value={tone} onChange={setTone} />
        </Field>
        <button className="dl-btn dl-btn-primary w-full" disabled={!name.trim()}>
          Put it on the mountain
        </button>
      </form>
    </Sheet>
  );
}

function TripSheet({ trip, isNew, onClose }: { trip: Trip | null; isNew: boolean; onClose: () => void }) {
  return (
    <Sheet open={!!trip || isNew} title={isNew ? "New trip" : trip?.name ?? ""} onClose={onClose}>
      {isNew ? <NewTrip onClose={onClose} /> : trip && <TripBody t={trip} onClose={onClose} />}
    </Sheet>
  );
}

function NewTrip({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ name: "", place: "", date: "", scene: "beach" as Trip["scene"], tone: "sky" as Tone });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!f.name.trim() || !f.date) return;
        plansStore.update((s) => ({ ...s, trips: [...s.trips, { id: uid(), ...f, name: f.name.trim(), list: [] }] }));
        onClose();
      }}
    >
      <Field label="Trip or big day">
        <input autoFocus className="dl-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Goa with the family" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Where">
          <input className="dl-input" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="Palolem" />
        </Field>
        <Field label="When">
          <input type="date" className="dl-input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
      </div>
      <Field label="Postcard">
        <div className="flex gap-1.5">
          {(["beach", "city", "race"] as const).map((sc) => (
            <button key={sc} type="button" className="dl-chip h-8 px-3" style={{ background: f.scene === sc ? "var(--dl-ink)" : "var(--dl-surface-2)", color: f.scene === sc ? "#fff" : "var(--dl-ink-2)" }} onClick={() => setF({ ...f, scene: sc })}>
              {sc === "beach" ? "🏝️ Beach" : sc === "city" ? "🏙️ City" : "🏁 Event"}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Colour">
        <ToneRow value={f.tone} onChange={(tone) => setF({ ...f, tone })} />
      </Field>
      <button className="dl-btn dl-btn-primary w-full" disabled={!f.name.trim() || !f.date}>
        Add the postcard
      </button>
    </form>
  );
}

function TripBody({ t, onClose }: { t: Trip; onClose: () => void }) {
  const [text, setText] = useState("");
  const d = daysUntil(t.date);
  return (
    <div>
      <p className="text-[13.5px] text-[var(--dl-ink-2)]">
        {t.place} · {niceDate(t.date, { weekday: "long", day: "numeric", month: "long" })} · {d >= 0 ? `${d} days to go` : "already happened"}
      </p>
      <Eyebrow className="mt-5">
        <span className="inline-flex items-center gap-1.5">
          <Luggage className="h-3.5 w-3.5" /> Packing and prep
        </span>
      </Eyebrow>
      <div className="divide-y divide-[var(--dl-line)]">
        {t.list.map((x) => (
          <div key={x.id} className="dl-row flex items-center gap-3 py-2">
            <Check2 on={x.done} label={x.text} onClick={() => patchTrip(t.id, (y) => ({ ...y, list: y.list.map((z) => (z.id === x.id ? { ...z, done: !z.done } : z)) }))} />
            <span className="min-w-0 flex-1 text-[14px]" style={{ textDecoration: x.done ? "line-through" : undefined }}>
              {x.text}
            </span>
            <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => patchTrip(t.id, (y) => ({ ...y, list: y.list.filter((z) => z.id !== x.id) }))}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      {!t.list.length && <Empty>Add what to pack and what to book.</Empty>}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          patchTrip(t.id, (y) => ({ ...y, list: [...y.list, { id: uid(), text: text.trim(), done: false }] }));
          setText("");
        }}
      >
        <input className="dl-input h-10 min-w-0 flex-1" placeholder="Sunscreen, book the train" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="dl-btn dl-btn-ghost h-10" disabled={!text.trim()}>
          Add
        </button>
      </form>
      <button
        className="dl-btn dl-btn-ghost mt-5"
        onClick={() => {
          if (!confirm(`Delete “${t.name}”?`)) return;
          plansStore.update((s) => ({ ...s, trips: s.trips.filter((x) => x.id !== t.id) }));
          onClose();
        }}
      >
        <Trash2 className="h-4 w-4" /> Delete trip
      </button>
    </div>
  );
}
