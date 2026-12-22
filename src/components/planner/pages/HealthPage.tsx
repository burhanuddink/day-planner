"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Activity, Droplet, Dumbbell, Flag, Footprints, GlassWater, HeartPulse, Minus, Moon, Plus, Salad, Scale, Trash2, Utensils, Watch } from "lucide-react";
import { Eyebrow, Meter, Metric, Panel, PanelHead } from "../ui";
import { TONE, uid } from "../store";
import { burst } from "../motion";
import { sip } from "../LifeRow";
import { PLATE_GOAL, healthStore, sleepHours, type Muscle } from "../data/health";
import { SPORTS, athleteStore, iso, readiness, type Sport } from "../data/extra";
import { daysUntil } from "../data/plans";
import { isApp, isIOS, lastSync, openHealthSettings, syncHealth } from "../native";
import { importHevyCsv, lastHevy } from "../hevy";
import { Bars, Check2, Empty, Field, PageTitle, Ring, Sheet, niceDate, toHHMM, toMin } from "./kit";

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MUSCLES: Muscle[] = ["shoulders", "chest", "arms", "core", "back", "legs"];

function Readiness() {
  const a = athleteStore.use();
  const today = iso(new Date());
  const r = a ? readiness(a, today) : null;
  const m = a?.mornings.find((x) => x.date === today);
  const [f, setF] = useState({ hrv: m?.hrv ?? 60, rhr: m?.rhr ?? 55, sleep: m?.sleep ?? 7.5, sore: m?.sore ?? 2 });
  if (!a) return null;
  const save = () => athleteStore.update((s) => ({ ...s, mornings: [...s.mornings.filter((x) => x.date !== today), { date: today, ...f }].sort((x, y) => x.date.localeCompare(y.date)).slice(-60) }));
  const last7 = a.mornings.slice(-7);
  const tone = !r ? "blue" : r.value >= 75 ? "green" : r.value >= 55 ? "sun" : "coral";
  return (
    <Panel className="lg:col-span-2">
      <PanelHead icon={HeartPulse} tone={tone} title="Readiness" sub={r ? r.tip : "Two minutes after you wake up. Read the numbers off your watch, or just guess sleep and soreness."} />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <Ring pct={r ? r.value / 100 : 0} tone={tone} size={150} stroke={13}>
          <span className="dl-display text-[44px] leading-none">{r ? r.value : "?"}</span>
          <span className="mt-1 text-[11.5px] font-semibold text-[var(--dl-ink-3)]">{r ? r.word : "Check in"}</span>
        </Ring>
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              { k: "hrv", label: "HRV (ms)", step: 1 },
              { k: "rhr", label: "Resting HR", step: 1 },
              { k: "sleep", label: "Sleep (h)", step: 0.25 },
              { k: "sore", label: "Soreness 1 to 5", step: 1 },
            ] as const
          ).map((x) => (
            <Field key={x.k} label={x.label}>
              <input
                type="number"
                inputMode="decimal"
                step={x.step}
                min={x.k === "sore" ? 1 : 0}
                max={x.k === "sore" ? 5 : undefined}
                className="dl-input"
                value={f[x.k]}
                onChange={(e) => setF({ ...f, [x.k]: Number(e.target.value) })}
              />
            </Field>
          ))}
          <button className="dl-btn dl-btn-primary col-span-2 sm:col-span-4" onClick={save}>
            {m ? "Update this morning" : "Save this morning"}
          </button>
        </div>
      </div>
      {last7.length > 1 && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <Eyebrow right={r && <span className="text-[11.5px] text-[var(--dl-ink-3)]">your average {r.hrvAvg} ms</span>}>Heart rate variability</Eyebrow>
            <Bars values={last7.map((x) => x.hrv)} labels={last7.map((x) => niceDate(x.date, { weekday: "short" }))} tone="green" highlight={last7[last7.length - 1].date === today ? last7.length - 1 : undefined} unit=" ms" />
          </div>
          <div>
            <Eyebrow>Sleep</Eyebrow>
            <Bars values={last7.map((x) => x.sleep)} labels={last7.map((x) => niceDate(x.date, { weekday: "short" }))} tone="ink" max={10} highlight={last7[last7.length - 1].date === today ? last7.length - 1 : undefined} unit=" h" />
          </div>
        </div>
      )}
    </Panel>
  );
}

function Body() {
  const a = athleteStore.use();
  const today = iso(new Date());
  const [f, setF] = useState({ kg: "", fat: "", muscle: "", water: "" });
  if (!a) return null;
  const body = a.body ?? [];
  const last = body[body.length - 1];
  const first = body[0];
  const recent = body.slice(-8);
  const change = last && first && last !== first ? Math.round((last.kg - first.kg) * 10) / 10 : 0;
  const toGoal = last && a.bodyGoal ? Math.round((last.kg - a.bodyGoal) * 10) / 10 : null;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Number(f.kg);
    if (!kg) return;
    const opt = (v: string) => (v ? Number(v) : undefined);
    athleteStore.update((s) => ({ ...s, body: [...(s.body ?? []).filter((x) => x.date !== today), { date: today, kg, fat: opt(f.fat), muscle: opt(f.muscle), water: opt(f.water) }].sort((x, y) => x.date.localeCompare(y.date)).slice(-365) }));
    setF({ kg: "", fat: "", muscle: "", water: "" });
  };
  return (
    <Panel>
      <PanelHead
        icon={Scale}
        tone="violet"
        title={last ? `${last.kg} kg` : "Body"}
        sub={last ? `${niceDate(last.date, { day: "numeric", month: "short" })}${change ? ` · ${change > 0 ? "+" : ""}${change} kg since ${niceDate(first.date, { day: "numeric", month: "short" })}` : ""}` : "Your weigh ins from the scale"}
        right={
          <label className="flex items-center gap-1 text-[12px] text-[var(--dl-ink-3)]">
            Goal
            <input className="dl-input h-8 w-16 px-2 text-[12.5px]" type="number" step="0.1" value={a.bodyGoal ?? ""} onChange={(e) => athleteStore.update((s) => ({ ...s, bodyGoal: e.target.value ? Number(e.target.value) : null }))} aria-label="Goal weight" />
          </label>
        }
      />
      {last && (
        <div className="mb-4 grid grid-cols-3 gap-2">
          <Metric label="Body fat" value={last.fat != null ? `${last.fat}%` : "?"} tone="coral" />
          <Metric label="Muscle" value={last.muscle != null ? `${last.muscle}` : "?"} sub="kg" tone="green" />
          <Metric label="To goal" value={toGoal != null ? `${toGoal > 0 ? toGoal : 0}` : "?"} sub="kg" tone="violet" />
        </div>
      )}
      {recent.length > 1 && <Bars values={recent.map((x) => x.kg)} labels={recent.map((x) => niceDate(x.date, { day: "numeric", month: "numeric" }))} tone="violet" max={Math.max(...recent.map((x) => x.kg)) * 1.02} highlight={recent.length - 1} unit=" kg" />}
      <form onSubmit={save} className="mt-auto grid grid-cols-4 gap-2 pt-4">
        <input className="dl-input h-10 px-2" type="number" step="0.1" placeholder="kg" value={f.kg} onChange={(e) => setF({ ...f, kg: e.target.value })} aria-label="Weight in kg" />
        <input className="dl-input h-10 px-2" type="number" step="0.1" placeholder="fat %" value={f.fat} onChange={(e) => setF({ ...f, fat: e.target.value })} aria-label="Body fat percent" />
        <input className="dl-input h-10 px-2" type="number" step="0.1" placeholder="muscle" value={f.muscle} onChange={(e) => setF({ ...f, muscle: e.target.value })} aria-label="Muscle in kg" />
        <button className="dl-btn dl-btn-primary h-10 px-2" disabled={!Number(f.kg)}>
          Save
        </button>
      </form>
    </Panel>
  );
}

function Water() {
  const h = healthStore.use();
  if (!h) return null;
  const { glasses, goal, last } = h.water;
  return (
    <Panel>
      <PanelHead icon={Droplet} tone="sky" title="Water" sub={glasses >= goal ? "Goal reached. Nice." : `${goal - glasses} more to go${last ? `, last one at ${toHHMM(last)}` : ""}`} />
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {Array.from({ length: Math.max(goal, glasses) }, (_, i) => (
          <motion.span key={i} initial={false} animate={{ scale: i < glasses ? 1 : 0.92 }} className="flex h-14 items-end justify-center overflow-hidden rounded-xl" style={{ background: "var(--dl-glass)" }}>
            <motion.span className="w-full" style={{ background: TONE.sky.ink }} initial={false} animate={{ height: i < glasses ? "78%" : "0%" }} transition={{ type: "spring", stiffness: 200, damping: 20 }} />
          </motion.span>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2 pt-5">
        <button
          className="dl-btn dl-btn-primary flex-1"
          onClick={(e) => {
            sip();
            burst(e.clientX, e.clientY, { count: 8, word: glasses + 1 === goal ? "Hydrated!" : undefined });
          }}
        >
          <GlassWater className="h-4 w-4" /> Drink a glass
        </button>
        <button className="dl-btn dl-btn-ghost w-10 px-0" aria-label="Take one off" onClick={() => healthStore.update((s) => ({ ...s, water: { ...s.water, glasses: Math.max(0, s.water.glasses - 1) } }))}>
          <Minus className="h-4 w-4" />
        </button>
        <select className="dl-input dl-select h-[38px] w-[92px]" aria-label="Daily goal" value={goal} onChange={(e) => healthStore.update((s) => ({ ...s, water: { ...s.water, goal: Number(e.target.value) } }))}>
          {[6, 7, 8, 9, 10, 12].map((n) => (
            <option key={n} value={n}>
              Goal {n}
            </option>
          ))}
        </select>
      </div>
    </Panel>
  );
}

function Workout() {
  const h = healthStore.use();
  const [f, setF] = useState({ name: "", sets: 3, reps: "10 reps", muscles: [] as Muscle[] });
  if (!h) return null;
  const ex = h.workout.exercises;
  const total = ex.reduce((n, e) => n + e.sets, 0);
  const done = ex.reduce((n, e) => n + Math.min(e.sets, e.done), 0);
  const todayMuscles = new Set(ex.filter((e) => e.done > 0).flatMap((e) => e.muscles));
  return (
    <Panel>
      <PanelHead
        icon={Dumbbell}
        tone="coral"
        title={
          <input
            className="w-full bg-transparent outline-none"
            value={h.workout.name}
            onChange={(e) => healthStore.update((s) => ({ ...s, workout: { ...s.workout, name: e.target.value } }))}
            aria-label="Workout name"
          />
        }
        sub={total ? `${done} of ${total} sets` : "Add the exercises you plan to do"}
      />
      <div className="divide-y divide-[var(--dl-line)]">
        {ex.map((e) => (
          <div key={e.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{e.name}</p>
              <p className="text-[12px] text-[var(--dl-ink-3)]">
                {e.sets} sets · {e.reps}
              </p>
            </div>
            <div className="flex gap-1">
              {Array.from({ length: e.sets }, (_, i) => (
                <button
                  key={i}
                  aria-label={`Set ${i + 1}`}
                  onClick={(ev) => {
                    const to = e.done > i ? i : i + 1;
                    if (to === e.sets) burst(ev.clientX, ev.clientY, { count: 10 });
                    healthStore.update((s) => ({ ...s, workout: { ...s.workout, exercises: s.workout.exercises.map((x) => (x.id === e.id ? { ...x, done: to } : x)) } }));
                  }}
                  className="h-7 w-7 rounded-full border text-[11px] font-bold transition-colors"
                  style={{ background: i < e.done ? TONE.coral.ink : "transparent", borderColor: i < e.done ? TONE.coral.ink : "var(--dl-line-2)", color: i < e.done ? "#fff" : "var(--dl-ink-3)" }}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => healthStore.update((s) => ({ ...s, workout: { ...s.workout, exercises: s.workout.exercises.filter((x) => x.id !== e.id) } }))}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      <form
        className="mt-3 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.name.trim()) return;
          healthStore.update((s) => ({ ...s, workout: { ...s.workout, exercises: [...s.workout.exercises, { id: uid(), name: f.name.trim(), sets: f.sets, reps: f.reps, done: 0, muscles: f.muscles.length ? f.muscles : ["core"] }] } }));
          setF({ name: "", sets: 3, reps: "10 reps", muscles: [] });
        }}
      >
        <div className="flex gap-2">
          <input className="dl-input h-10 min-w-0 flex-1" placeholder="Add an exercise" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className="dl-input h-10 w-16" type="number" min={1} max={10} value={f.sets} onChange={(e) => setF({ ...f, sets: Number(e.target.value) || 1 })} aria-label="Sets" />
          <input className="dl-input h-10 w-24" value={f.reps} onChange={(e) => setF({ ...f, reps: e.target.value })} aria-label="Reps" />
        </div>
        {f.name && (
          <div className="flex flex-wrap gap-1">
            {MUSCLES.map((mu) => {
              const on = f.muscles.includes(mu);
              return (
                <button key={mu} type="button" onClick={() => setF({ ...f, muscles: on ? f.muscles.filter((x) => x !== mu) : [...f.muscles, mu] })} className="dl-chip h-7 px-2.5 capitalize" style={{ background: on ? TONE.coral.ink : TONE.coral.soft, color: on ? "#fff" : TONE.coral.ink }}>
                  {mu}
                </button>
              );
            })}
            <button className="dl-btn dl-btn-ghost dl-btn-sm ml-auto">Add</button>
          </div>
        )}
      </form>
      <Eyebrow className="mt-5">Trained this week</Eyebrow>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {MUSCLES.map((mu) => {
          const days = h.trainedThisWeek[mu] ?? [];
          const now = todayMuscles.has(mu);
          const n = days.length + (now ? 1 : 0);
          return (
            <div key={mu} className="rounded-xl p-2 text-center" style={{ background: n ? TONE.coral.soft : "var(--dl-surface-2)" }}>
              <p className="text-[11.5px] font-semibold capitalize" style={{ color: n ? TONE.coral.ink : "var(--dl-ink-3)" }}>
                {mu}
              </p>
              <p className="text-[10.5px] text-[var(--dl-ink-3)]">{n ? [...days, ...(now ? ["today"] : [])].join(", ") : "rested"}</p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function StepsSleep() {
  const h = healthStore.use();
  const [add, setAdd] = useState("");
  if (!h) return null;
  const d = (new Date().getDay() + 6) % 7;
  const week = h.steps.week.map((v, i) => (i === d ? h.steps.today : i > d ? 0 : v));
  const hours = sleepHours(h.sleep.bed, h.sleep.wake);
  const avg = h.sleep.nights.filter(Boolean).length ? h.sleep.nights.filter(Boolean).reduce((a, b) => a + b, 0) / h.sleep.nights.filter(Boolean).length : 0;
  return (
    <>
      <Panel>
        <PanelHead icon={Footprints} tone="green" title={`${h.steps.today.toLocaleString()} steps`} sub={h.steps.today >= h.steps.goal ? "Goal reached, the Move habit is ticked" : `${(h.steps.goal - h.steps.today).toLocaleString()} to your ${h.steps.goal.toLocaleString()} goal`} />
        <Meter pct={h.steps.today / h.steps.goal} tone="green" className="mb-5" height={8} />
        <Bars values={week} labels={WD} tone="green" max={Math.max(h.steps.goal * 1.2, ...week)} highlight={d} />
        <form
          className="mt-auto flex gap-2 pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(add);
            if (!n) return;
            healthStore.update((s) => ({ ...s, steps: { ...s.steps, today: Math.max(0, n) } }));
            setAdd("");
          }}
        >
          <input className="dl-input h-10 min-w-0 flex-1" type="number" inputMode="numeric" placeholder="Steps on your phone or watch" value={add} onChange={(e) => setAdd(e.target.value)} />
          <button className="dl-btn dl-btn-ghost h-10">Set</button>
          <button type="button" className="dl-btn dl-btn-ghost h-10" onClick={() => healthStore.update((s) => ({ ...s, steps: { ...s.steps, today: s.steps.today + 1000 } }))}>
            +1k
          </button>
        </form>
      </Panel>
      <Panel>
        <PanelHead icon={Moon} tone="ink" title={`${hours} hours`} sub={avg ? `Last seven nights average ${avg.toFixed(1)} h` : "Set when you went to bed and woke up"} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bed">
            <input type="time" className="dl-input" value={toHHMM(h.sleep.bed)} onChange={(e) => healthStore.update((s) => ({ ...s, sleep: { ...s.sleep, bed: toMin(e.target.value) } }))} />
          </Field>
          <Field label="Woke">
            <input type="time" className="dl-input" value={toHHMM(h.sleep.wake)} onChange={(e) => healthStore.update((s) => ({ ...s, sleep: { ...s.sleep, wake: toMin(e.target.value) } }))} />
          </Field>
        </div>
        <div className="mt-5">
          <Bars values={h.sleep.nights} labels={h.sleep.nights.map((_, i) => (i === h.sleep.nights.length - 1 ? "Last" : `${h.sleep.nights.length - 1 - i}`))} tone="ink" max={10} highlight={h.sleep.nights.length - 1} unit=" h" />
        </div>
        <p className="mt-auto pt-4 text-[11.5px] text-[var(--dl-ink-3)]">Each morning last night&apos;s hours join the chart.</p>
      </Panel>
    </>
  );
}

function Sessions() {
  const a = athleteStore.use();
  const [open, setOpen] = useState(false);
  if (!a) return null;
  const weekAgo = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return iso(d); })();
  const week = a.sessions.filter((s) => s.date >= weekAgo);
  const load = week.reduce((n, s) => n + s.mins * s.effort, 0);
  const km = week.reduce((n, s) => n + (s.km ?? 0), 0);
  const mins = week.reduce((n, s) => n + s.mins, 0);
  const pace = (s: (typeof a.sessions)[number]) => {
    if (!s.km) return "";
    if (s.sport === "run" || s.sport === "walk") {
      const p = s.mins / s.km;
      return `${Math.floor(p)}:${String(Math.round((p % 1) * 60)).padStart(2, "0")} /km`;
    }
    if (s.sport === "ride") return `${(s.km / (s.mins / 60)).toFixed(1)} km/h`;
    return `${Math.round((s.mins * 60) / (s.km * 10))}s /100m`;
  };
  return (
    <Panel className="lg:col-span-2">
      <PanelHead icon={Activity} tone="blue" title="Training log" sub="Every run, ride, swim and lift. Log it by hand from your watch app." right={<button className="dl-btn dl-btn-primary dl-btn-sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> Log a session</button>} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Sessions, 7 days" value={week.length} tone="blue" />
        <Metric label="Time" value={`${Math.floor(mins / 60)}h ${mins % 60}m`} tone="violet" />
        <Metric label="Distance" value={`${km.toFixed(1)} km`} tone="green" />
        <Metric label={week.some((s) => s.volume) ? "Lifted, 7 days" : "Training load"} value={week.some((s) => s.volume) ? `${Math.round(week.reduce((n, s) => n + (s.volume ?? 0), 0) / 1000)}t` : load} sub={week.some((s) => s.volume) ? "tonnes from Hevy" : "minutes × effort"} tone="coral" />
      </div>
      <div className="divide-y divide-[var(--dl-line)]">
        {[...a.sessions].reverse().slice(0, 8).map((s) => (
          <div key={s.id} className="flex items-center gap-3 py-2.5">
            <span className="dl-chip w-14 justify-center" style={{ background: TONE[SPORTS[s.sport].tone].soft, color: TONE[SPORTS[s.sport].tone].ink }}>
              {SPORTS[s.sport].label}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{s.title}</p>
              <p className="truncate text-[12px] text-[var(--dl-ink-3)]">
                {[niceDate(s.date), `${s.mins} min`, s.km ? `${s.km} km` : "", pace(s), s.hr ? `${s.hr} bpm` : "", s.sets ? `${s.sets} sets` : "", s.volume ? `${s.volume.toLocaleString()} kg lifted` : "", s.source === "hevy" ? "" : `effort ${s.effort}/10`].filter(Boolean).join(" · ")}
              </p>
              {s.detail && <p className="truncate text-[11.5px] text-[var(--dl-ink-3)]">{s.detail}</p>}
            </div>
            <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => athleteStore.update((x) => ({ ...x, sessions: x.sessions.filter((y) => y.id !== s.id) }))}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      {!a.sessions.length && <Empty>No sessions yet.</Empty>}
      <SessionSheet open={open} onClose={() => setOpen(false)} />
    </Panel>
  );
}

function SessionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ sport: "run" as Sport, title: "", date: iso(new Date()), mins: 30, km: "", hr: "", effort: 5 });
  return (
    <Sheet open={open} title="Log a session" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          athleteStore.update((s) => ({
            ...s,
            sessions: [...s.sessions, { id: uid(), sport: f.sport, title: f.title.trim() || SPORTS[f.sport].label, date: f.date, mins: f.mins, km: f.km ? Number(f.km) : undefined, hr: f.hr ? Number(f.hr) : undefined, effort: f.effort }].sort((a, b) => a.date.localeCompare(b.date)),
          }));
          if (f.date === iso(new Date()) && ["run", "walk", "ride"].includes(f.sport) && f.mins >= 30)
            healthStore.update((h) => ({ ...h, steps: { ...h.steps, today: Math.max(h.steps.today, h.steps.goal) } }));
          setF({ ...f, title: "", km: "", hr: "" });
          onClose();
        }}
      >
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SPORTS) as Sport[]).map((sp) => (
            <button key={sp} type="button" onClick={() => setF({ ...f, sport: sp })} className="dl-chip h-8 px-3" style={{ background: f.sport === sp ? TONE[SPORTS[sp].tone].ink : TONE[SPORTS[sp].tone].soft, color: f.sport === sp ? "#fff" : TONE[SPORTS[sp].tone].ink }}>
              {SPORTS[sp].label}
            </button>
          ))}
        </div>
        <Field label="Name">
          <input className="dl-input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Easy run, intervals, push day" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Day">
            <input type="date" className="dl-input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Minutes">
            <input type="number" className="dl-input" value={f.mins} onChange={(e) => setF({ ...f, mins: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Distance (km)">
            <input type="number" step="0.1" className="dl-input" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} placeholder="Optional" />
          </Field>
          <Field label="Average HR">
            <input type="number" className="dl-input" value={f.hr} onChange={(e) => setF({ ...f, hr: e.target.value })} placeholder="Optional" />
          </Field>
        </div>
        <Field label={`How hard, ${f.effort} of 10`}>
          <input type="range" min={1} max={10} value={f.effort} onChange={(e) => setF({ ...f, effort: Number(e.target.value) })} className="dl-range w-full" />
        </Field>
        <button className="dl-btn dl-btn-primary w-full">Save session</button>
      </form>
    </Sheet>
  );
}

function FuelCard() {
  const a = athleteStore.use();
  const h = healthStore.use();
  if (!a || !h) return null;
  const today = iso(new Date());
  const fuel = a.fuel.date === today ? a.fuel : { date: today, kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const bump = (k: "kcal" | "protein" | "carbs" | "fat", n: number) => athleteStore.update((s) => ({ ...s, fuel: { ...fuel, [k]: Math.max(0, fuel[k] + n) } }));
  const rows = [
    { k: "kcal" as const, label: "Calories", unit: "kcal", tone: "sun" as const, steps: [100, 250] },
    { k: "protein" as const, label: "Protein", unit: "g", tone: "coral" as const, steps: [10, 25] },
    { k: "carbs" as const, label: "Carbs", unit: "g", tone: "blue" as const, steps: [15, 40] },
    { k: "fat" as const, label: "Fat", unit: "g", tone: "violet" as const, steps: [5, 15] },
  ];
  return (
    <Panel>
      <PanelHead icon={Utensils} tone="sun" title="Fuel" sub="Today's food against your targets. Tap the numbers to change a target." />
      <div className="space-y-3.5">
        {rows.map((r) => (
          <div key={r.k}>
            <div className="mb-1 flex items-center gap-2 text-[13px]">
              <span className="font-semibold">{r.label}</span>
              <span className="tabular-nums text-[var(--dl-ink-3)]">
                {fuel[r.k]} /{" "}
                <input
                  aria-label={`${r.label} target`}
                  className="w-14 bg-transparent tabular-nums outline-none"
                  type="number"
                  value={a.targets[r.k]}
                  onChange={(e) => athleteStore.update((s) => ({ ...s, targets: { ...s.targets, [r.k]: Number(e.target.value) || 0 } }))}
                />
                {r.unit}
              </span>
              <span className="ml-auto flex gap-1">
                {r.steps.map((n) => (
                  <button key={n} className="dl-chip h-6" style={{ background: TONE[r.tone].soft, color: TONE[r.tone].ink }} onClick={() => bump(r.k, n)}>
                    +{n}
                  </button>
                ))}
                <button className="dl-chip dl-chip-grey h-6" onClick={() => bump(r.k, -r.steps[0])} aria-label="Less">
                  −
                </button>
              </span>
            </div>
            <Meter pct={fuel[r.k] / Math.max(1, a.targets[r.k])} tone={r.tone} />
          </div>
        ))}
      </div>
      <Eyebrow className="mt-6">
        <span className="inline-flex items-center gap-1.5">
          <Salad className="h-3.5 w-3.5" /> Plate today
        </span>
      </Eyebrow>
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(PLATE_GOAL) as (keyof typeof PLATE_GOAL)[]).map((k) => (
          <button
            key={k}
            onClick={() => healthStore.update((s) => ({ ...s, plate: { ...s.plate, [k]: (s.plate[k] + 1) % (PLATE_GOAL[k] + 2) } }))}
            className="rounded-xl bg-[var(--dl-surface-2)] p-2 text-center"
            title="Tap to add a portion"
          >
            <p className="text-[11.5px] font-semibold capitalize">{k}</p>
            <p className="dl-display text-[22px] leading-none tabular-nums">
              {h.plate[k]}
              <span className="text-[12px] text-[var(--dl-ink-3)]">/{PLATE_GOAL[k]}</span>
            </p>
          </button>
        ))}
      </div>
    </Panel>
  );
}

function RacePlan({ wide = false }: { wide?: boolean }) {
  const a = athleteStore.use();
  const [text, setText] = useState("");
  const [f, setF] = useState({ name: "", date: "", goal: "" });
  if (!a) return null;
  const r = a.race;
  if (!r)
    return (
      <Panel className={wide ? "lg:col-span-2" : ""}>
        <PanelHead icon={Flag} tone="green" title="Race plan" sub="Training for something? Add it and get a countdown and a phase for each week." />
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!f.name.trim() || !f.date) return;
            athleteStore.update((s) => ({ ...s, race: { name: f.name.trim(), date: f.date, goal: f.goal.trim(), steps: [] } }));
          }}
        >
          <input className="dl-input" placeholder="Mumbai half marathon" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" className="dl-input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Race day" />
            <input className="dl-input" placeholder="Goal time" value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} />
          </div>
          <button className="dl-btn dl-btn-primary w-full" disabled={!f.name.trim() || !f.date}>
            Add the race
          </button>
        </form>
      </Panel>
    );
  const d = daysUntil(r.date);
  const weeks = Math.ceil(d / 7);
  const phase = d < 0 ? { k: "Done", t: "Race day has passed. How did it go?" } : weeks <= 2 ? { k: "Taper", t: "Less volume, keep a little speed, sleep a lot." } : weeks <= 6 ? { k: "Peak", t: "Your longest and most race like sessions." } : weeks <= 12 ? { k: "Build", t: "Add one quality session a week and grow the long one." } : { k: "Base", t: "Easy miles, strength, build the habit." };
  const done = r.steps.filter((x) => x.done).length;
  const setRace = (fn: (x: NonNullable<typeof r>) => NonNullable<typeof r>) => athleteStore.update((s) => (s.race ? { ...s, race: fn(s.race) } : s));
  return (
    <Panel className={wide ? "lg:col-span-2" : ""}>
      <PanelHead
        icon={Flag}
        tone="green"
        title={r.name}
        sub={`${niceDate(r.date, { day: "numeric", month: "long", year: "numeric" })}${r.goal ? ` · goal ${r.goal}` : ""}`}
        right={
          <button aria-label="Remove race" className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dl-ink-3)] hover:bg-[var(--dl-surface-2)]" onClick={() => confirm("Remove this race plan?") && athleteStore.update((s) => ({ ...s, race: null }))}>
            <Trash2 className="h-4 w-4" />
          </button>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Metric label="Days to go" value={Math.max(0, d)} tone="green" />
        <Metric label="Phase" value={phase.k} sub={d >= 0 ? `${weeks} weeks out` : ""} tone="sun" />
      </div>
      <p className="mb-4 text-[13px] text-[var(--dl-ink-2)]">{phase.t}</p>
      <Eyebrow right={<span className="text-[11.5px] text-[var(--dl-ink-3)]">{done}/{r.steps.length}</span>}>Key sessions and prep</Eyebrow>
      <div className="divide-y divide-[var(--dl-line)]">
        {r.steps.map((x) => (
          <div key={x.id} className="dl-row flex items-center gap-3 py-2">
            <Check2 on={x.done} label={x.text} onClick={() => setRace((y) => ({ ...y, steps: y.steps.map((z) => (z.id === x.id ? { ...z, done: !z.done } : z)) }))} />
            <span className="min-w-0 flex-1 text-[13.5px]" style={{ textDecoration: x.done ? "line-through" : undefined }}>
              {x.text}
            </span>
            <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => setRace((y) => ({ ...y, steps: y.steps.filter((z) => z.id !== x.id) }))}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      <form
        className="mt-auto flex gap-2 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setRace((y) => ({ ...y, steps: [...y.steps, { id: uid(), text: text.trim(), done: false }] }));
          setText("");
        }}
      >
        <input className="dl-input h-10 min-w-0 flex-1" placeholder="Add a session or a prep step" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="dl-btn dl-btn-ghost h-10" disabled={!text.trim()}>
          Add
        </button>
      </form>
    </Panel>
  );
}

function MealPlan() {
  const h = healthStore.use();
  const [f, setF] = useState({ day: (new Date().getDay() + 6) % 7, name: "", items: "" });
  if (!h) return null;
  const on = h.meals.filter((m) => m.on);
  const items = Array.from(new Set(on.flatMap((m) => m.items)));
  return (
    <Panel className="lg:col-span-2">
      <PanelHead icon={Salad} tone="green" title="Meal plan" sub={`${on.length} dinners planned, ${items.length} things on the family shopping list`} right={<a href="#family" className="dl-chip dl-chip-grey">Shopping list ↗</a>} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
        {WD.map((w, i) => {
          const meals = h.meals.filter((m) => m.day === i);
          return (
            <div key={w} className="flex min-h-[110px] flex-col gap-1.5 rounded-2xl bg-[var(--dl-surface-2)] p-2.5">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--dl-ink-3)] uppercase">{w}</p>
              {meals.map((m) => (
                <div key={m.id} className="rounded-xl bg-white p-2 shadow-sm" style={{ opacity: m.on ? 1 : 0.55 }}>
                  <div className="flex items-start gap-1.5">
                    <Check2 on={m.on} label={`Plan ${m.name}`} onClick={() => healthStore.update((s) => ({ ...s, meals: s.meals.map((x) => (x.id === m.id ? { ...x, on: !x.on } : x)) }))} />
                    <p className="min-w-0 flex-1 text-[12.5px] leading-tight font-semibold">{m.name}</p>
                    <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => healthStore.update((s) => ({ ...s, meals: s.meals.filter((x) => x.id !== m.id) }))}>
                      ×
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--dl-ink-3)]">{m.items.join(", ")}</p>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.name.trim()) return;
          const its = f.items.split(",").map((x) => x.trim()).filter(Boolean);
          healthStore.update((s) => ({ ...s, meals: [...s.meals, { id: uid(), day: f.day, name: f.name.trim(), items: its, on: true }] }));
          setF({ ...f, name: "", items: "" });
        }}
      >
        <select className="dl-input dl-select h-10 w-[88px]" value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })} aria-label="Day">
          {WD.map((w, i) => (
            <option key={w} value={i}>
              {w}
            </option>
          ))}
        </select>
        <input className="dl-input h-10 min-w-[140px] flex-1" placeholder="Dal and rice" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="dl-input h-10 min-w-[180px] flex-[2]" placeholder="What to buy, with commas" value={f.items} onChange={(e) => setF({ ...f, items: e.target.value })} />
        <button className="dl-btn dl-btn-ghost h-10" disabled={!f.name.trim()}>
          Add
        </button>
      </form>
      <p className="mt-3 text-[11.5px] text-[var(--dl-ink-3)]">Ticked meals put their ingredients on the Family shopping list. Untick one and its unbought items come off.</p>
    </Panel>
  );
}

/**
 * Watch data. A web page can't read a watch or Android Health Connect, so
 * for now numbers come in by hand or from a CSV file with a header row:
 *   date,steps,sleep,rhr,hrv,weight,fat,muscle,water
 *   (date as YYYY-MM-DD, sleep in hours, weight and muscle in kg, fat and water in %)
 * Any column can be missing. An Android wrapper could later fill the same
 * fields from Health Connect.
 */
export function importWatchCsv(text: string) {
  const rows = text.trim().split(/\r?\n/).map((r) => r.split(/[,;\t]/).map((c) => c.trim()));
  const head = rows.shift()?.map((h) => h.toLowerCase()) ?? [];
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h.includes(n)));
  const ci = { date: col("date", "day"), steps: col("step"), sleep: col("sleep"), rhr: col("rhr", "resting"), hrv: col("hrv", "variab"), kg: col("weight", "kg"), fat: col("fat"), muscle: col("muscle"), water: col("water") };
  if (ci.date < 0) throw new Error("The file needs a date column.");
  const today = iso(new Date());
  const mon = new Date();
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const monKey = iso(mon);
  let n = 0;
  rows.forEach((r) => {
    const date = r[ci.date];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const num = (i: number) => (i >= 0 && r[i] !== "" && !Number.isNaN(Number(r[i])) ? Number(r[i]) : undefined);
    const steps = num(ci.steps), sleep = num(ci.sleep), rhr = num(ci.rhr), hrv = num(ci.hrv);
    const kg = num(ci.kg), fat = num(ci.fat), muscle = num(ci.muscle), water = num(ci.water);
    if (kg != null)
      athleteStore.update((a) => ({ ...a, body: [...(a.body ?? []).filter((x) => x.date !== date), { date, kg, fat, muscle, water }].sort((x, y) => x.date.localeCompare(y.date)).slice(-365) }));
    if (steps != null && date >= monKey && date <= today)
      healthStore.update((h) => {
        const wd = (new Date(date + "T00:00:00").getDay() + 6) % 7;
        return date === today ? { ...h, steps: { ...h.steps, today: steps } } : { ...h, steps: { ...h.steps, week: h.steps.week.map((v, i) => (i === wd ? steps : v)) } };
      });
    if (sleep != null || rhr != null || hrv != null)
      athleteStore.update((a) => {
        const old = a.mornings.find((m) => m.date === date);
        const m = { date, hrv: hrv ?? old?.hrv ?? 0, rhr: rhr ?? old?.rhr ?? 0, sleep: sleep ?? old?.sleep ?? 0, sore: old?.sore ?? 2 };
        return { ...a, mornings: [...a.mornings.filter((x) => x.date !== date), m].sort((x, y) => x.date.localeCompare(y.date)).slice(-60) };
      });
    n++;
  });
  return n;
}

function WatchData() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const app = isApp();
  const last = app ? lastSync() : null;
  const run = async (ask: boolean) => {
    setBusy(true);
    const r = await syncHealth(ask).catch(() => ({ ok: false, message: "Health Connect didn't answer. Try again.", got: [] }));
    setMsg(r.message);
    setBusy(false);
  };
  return (
    <Panel>
      <PanelHead icon={Watch} tone="violet" title="Watch and scale" sub={app ? (last ? `From Health Connect, last read ${new Date(last).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Steps, sleep, heart rate, weight and body fat from Health Connect") : "In the Android app these fill themselves from Health Connect."} />
      {app ? (
        <div className="space-y-3 text-[13px] text-[var(--dl-ink-2)]">
          <p>Your Noise watch and FitDays scale write to Health Connect, and the planner reads from it each time you open the app. It only reads, it never writes anything back.</p>
          <div className="flex flex-wrap gap-2">
            <button className="dl-btn dl-btn-primary dl-btn-sm" disabled={busy} onClick={() => run(true)}>
              Allow access
            </button>
            <button className="dl-btn dl-btn-ghost dl-btn-sm" disabled={busy} onClick={() => run(false)}>
              {busy ? "Reading" : "Read now"}
            </button>
            <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => openHealthSettings()}>
              Health Connect settings
            </button>
          </div>
          {msg && <p className="text-[12px] text-[var(--dl-primary)]">{msg}</p>}
        </div>
      ) : (
        <div className="grid gap-3 text-[13px] text-[var(--dl-ink-2)]">
          <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
            <p className="font-semibold text-[var(--dl-ink)]">On this laptop, type them in</p>
            <p className="mt-1">Steps in the Steps card, heart rate variability, resting heart rate and sleep in the Readiness check, weight and body fat in the Body card. Or open a backup file from the phone app.</p>
          </div>
          <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
            <p className="font-semibold text-[var(--dl-ink)]">Or bring in a file</p>
            <p className="mt-1">A CSV with a header row of date, steps, sleep, rhr, hrv, weight, fat, muscle, water. Any of the columns can be left out.</p>
            <CsvPick onDone={setMsg} />
            {msg && <p className="mt-2 text-[12px] text-[var(--dl-primary)]">{msg}</p>}
          </div>
        </div>
      )}
    </Panel>
  );
}

function HevyCard() {
  const [msg, setMsg] = useState("");
  const a = athleteStore.use();
  const last = lastHevy();
  const fromHevy = a?.sessions.filter((s) => s.source === "hevy").length ?? 0;
  const viaHc = a?.sessions.filter((s) => s.source === "health" && /hevy/i.test(s.detail ?? "")).length ?? 0;
  return (
    <Panel className="lg:col-span-2">
      <PanelHead icon={Dumbbell} tone="blue" title="Hevy" sub={fromHevy ? `${fromHevy} workouts with every set${last ? `, last import ${new Date(last).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}` : "Your gym log, free, no Hevy Pro needed"} />
      <div className="grid gap-3 text-[13px] text-[var(--dl-ink-2)] sm:grid-cols-2">
        <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
          <p className="font-semibold text-[var(--dl-ink)]">Every set, weight and rep</p>
          <p className="mt-1">In Hevy: Profile, Settings, Export and Import Data, Export Workouts. Then choose that file here. Bring it in again whenever you like; workouts already in are updated, not doubled.</p>
          <label className="dl-btn dl-btn-primary dl-btn-sm mt-2 cursor-pointer">
            Choose the Hevy export
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const r = importHevyCsv(await f.text());
                  setMsg(r.workouts ? `Brought in ${r.workouts} workouts and ${r.sets} sets${r.replaced ? `, replacing ${r.replaced} shorter copies from Health Connect` : ""}.` : "No workouts found in that file.");
                } catch (err) {
                  setMsg(err instanceof Error ? err.message : "That file couldn't be read.");
                }
                e.target.value = "";
              }}
            />
          </label>
          {msg && <p className="mt-2 text-[12px] text-[var(--dl-primary)]">{msg}</p>}
        </div>
        <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
          <p className="font-semibold text-[var(--dl-ink)]">Each workout, by itself</p>
          <p className="mt-1">{isApp() ? `In Hevy: Settings, Integrations, Health Connect, and keep "Sync with Health Connect" on when you save a workout. The app then picks up the time and length of each one${viaHc ? `, ${viaHc} so far` : ""}, without the sets.` : "In the Android app, workouts Hevy saves to Health Connect come in by themselves, with the time and length but not the sets."}</p>
        </div>
      </div>
    </Panel>
  );
}

function CsvPick({ onDone }: { onDone: (m: string) => void }) {
  return (
    <label className="dl-btn dl-btn-ghost dl-btn-sm mt-2 cursor-pointer">
      Choose a CSV
      <input
        type="file"
        accept=".csv,text/csv,text/plain"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const n = importWatchCsv(await f.text());
            onDone(n ? `Brought in ${n} ${n === 1 ? "day" : "days"}.` : "No rows with a date like 2026-12-22 were found.");
          } catch (err) {
            onDone(err instanceof Error ? err.message : "That file couldn't be read.");
          }
          e.target.value = "";
        }}
      />
    </label>
  );
}

export default function HealthPage() {
  const [ios] = useState(() => isIOS());
  return (
    <div className="space-y-5 pb-6">
      <PageTitle eyebrow="Health" title="Body, sleep and fuel" sub={`Water, a workout, steps, sleep and meals, plus the athlete view: a morning readiness check, a training log, fuel targets and a race plan. ${ios ? "Everything here is typed in by you." : "In the Android app your watch, scale and Hevy fill parts of it through Health Connect."}`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <Readiness />
        <Body />
        <Water />
        <StepsSleep />
        <Workout />
        <FuelCard />
        <Sessions />
        {!ios && <HevyCard />}
        <RacePlan wide={ios} />
        {!ios && <WatchData />}
        <MealPlan />
      </div>
    </div>
  );
}
