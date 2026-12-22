"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, Check, Droplet, Flag, Footprints, HeartPulse, Leaf, Moon, PenLine, Plus, Sparkles, Trash2, Users, Wallet } from "lucide-react";
import { TONE, getDay, reloadDay, uid, update as updateDay, type Habit, type Tone } from "./store";
import { STORES } from "./kv";
import { CURRENCIES, activeProfile, ns, readCurrency, renameProfile, type Profile } from "./profile";
import { LOOKS, freshData } from "./fresh";
import { healthStore } from "./data/health";
import { moneyStore } from "./data/money";
import { plansStore, type Goal } from "./data/plans";
import { familyStore } from "./data/family";
import { athleteStore } from "./data/extra";
import { Field, ToneRow, toHHMM, toMin } from "./pages/kit";
import { Avatar } from "./pages/FamilyPage";
import { isApp, syncHealth } from "./native";
import SyncPanel from "./SyncPanel";
import { syncConfigured } from "./sync";

/**
 * First run: a few short steps so the planner starts with your own name,
 * habits, goals, targets, budget and household instead of anyone else's.
 * Every step can be skipped, and Settings can open this again to edit.
 */

const SETUP_KEY = "dp_setup";
export const isSetUp = () => {
  try {
    return localStorage.getItem(ns(SETUP_KEY)) === "1";
  } catch {
    return true; // storage blocked: don't trap anyone in setup
  }
};

type HabitIcon = Habit["icon"];
interface HabitPick {
  id: string;
  name: string;
  icon: HabitIcon;
  tone: Tone;
  goal: string;
  on: boolean;
}
interface GoalPick {
  id: string;
  name: string;
  why: string;
  due: string;
  steps: string;
  tone: Tone;
  habits: string[];
  keep?: Goal; // an existing goal being edited
}
interface PersonPick {
  id: string;
  name: string;
  role: string;
  tone: Tone;
  look: number;
}

/** The habits on Today that other pages can tick for you keep these ids. */
const PRESETS: HabitPick[] = [
  { id: "h1", name: "Water", icon: "droplet", tone: "sky", goal: "8 glasses", on: true },
  { id: "h2", name: "Read", icon: "book", tone: "violet", goal: "20 pages", on: true },
  { id: "h3", name: "Move", icon: "run", tone: "green", goal: "30 minutes", on: true },
  { id: "h4", name: "Breathe", icon: "leaf", tone: "pink", goal: "10 minutes", on: false },
  { id: "h5", name: "Journal", icon: "pen", tone: "sun", goal: "3 lines", on: true },
  { id: "h6", name: "Sleep by 11", icon: "moon", tone: "ink", goal: "Lights out", on: false },
];
const ICONS: Record<HabitIcon, typeof Droplet> = { droplet: Droplet, book: BookOpen, run: Footprints, leaf: Leaf, moon: Moon, pen: PenLine };
const AUTO: Record<string, string> = { h1: "ticks itself when you hit your water goal", h2: "ticks itself at 20 pages in Library", h3: "ticks itself when the workout or step goal is done", h5: "ticks itself when you write in Journal" };

const STEPS = [
  { k: "You", Icon: Sparkles },
  { k: "Habits", Icon: Check },
  { k: "Goals", Icon: Flag },
  { k: "Health", Icon: HeartPulse },
  { k: "Money", Icon: Wallet },
  { k: "Family", Icon: Users },
];

function initial(first: boolean) {
  const p = activeProfile();
  const name = p.name === "Me" ? "" : p.name;
  if (first)
    return {
      name,
      tone: p.tone,
      habits: PRESETS.map((h) => ({ ...h })),
      focus: 4,
      goals: [] as GoalPick[],
      water: 8,
      steps: 8000,
      bed: 23 * 60,
      wake: 7 * 60,
      weight: "",
      currency: readCurrency(),
      daily: 1000,
      monthly: 30000,
      people: [] as PersonPick[],
    };
  const d = getDay();
  const h = healthStore.get();
  const m = moneyStore.get();
  const f = familyStore.get();
  const a = athleteStore.get();
  const mine = d.habits.map((x) => ({ id: x.id, name: x.name, icon: x.icon, tone: x.tone, goal: x.goal, on: true }));
  return {
    name: d.name,
    tone: p.tone,
    habits: [...mine, ...PRESETS.filter((x) => !mine.some((y) => y.id === x.id)).map((x) => ({ ...x, on: false }))],
    focus: d.focus.goal,
    goals: plansStore.get().goals.map((g) => ({ id: g.id, name: g.name, why: g.why, due: g.due ?? "", steps: "", tone: g.tone, habits: g.habits ?? [], keep: g })),
    water: h.water.goal,
    steps: h.steps.goal,
    bed: h.sleep.bed,
    wake: h.sleep.wake,
    weight: a.bodyGoal ? String(a.bodyGoal) : "",
    currency: readCurrency(),
    daily: m.dailyBudget,
    monthly: m.monthBudget,
    people: f.people.slice(1).map((x) => ({ id: x.id, name: x.name, role: x.role, tone: x.tone, look: Math.max(0, LOOKS.findIndex((l) => l.hairStyle === x.look.hairStyle && l.skin === x.look.skin)) })),
  };
}
type Answers = ReturnType<typeof initial>;

function apply(a: Answers, first: boolean) {
  const name = a.name.trim() || "friend";
  if (first) {
    // a clean planner for this profile, then load it into every store
    Object.entries(freshData(name, a.tone as Profile["tone"])).forEach(([k, v]) => localStorage.setItem(ns(k), JSON.stringify(v)));
    Object.values(STORES).forEach((s) => s.reload());
    reloadDay();
  }
  const habits = a.habits.filter((h) => h.on && h.name.trim());
  updateDay((s) => ({
    ...s,
    name,
    focus: { ...s.focus, goal: Math.max(1, a.focus) },
    habits: habits.map((h) => {
      const old = s.habits.find((x) => x.id === h.id);
      return { id: h.id, name: h.name.trim(), icon: h.icon, tone: h.tone, goal: h.goal.trim(), week: old?.week ?? [false, false, false, false, false, false, false], streak: old?.streak ?? 0 };
    }),
  }));
  plansStore.update((s) => ({
    ...s,
    goals: a.goals
      .filter((g) => g.name.trim())
      .map((g) => {
        const more = g.steps.split("\n").map((x) => x.trim()).filter(Boolean).map((title) => ({ id: uid(), title, done: false }));
        const base = g.keep ?? { id: g.id, name: "", why: "", tone: g.tone, milestones: [] };
        return { ...base, name: g.name.trim(), short: g.name.trim().split(" ").slice(0, 3).join(" "), why: g.why.trim(), due: g.due || undefined, tone: g.tone, habits: g.habits.filter((id) => habits.some((h) => h.id === id)), milestones: [...base.milestones, ...more] };
      }),
  }));
  healthStore.update((s) => ({ ...s, water: { ...s.water, goal: a.water }, steps: { ...s.steps, goal: a.steps }, sleep: { ...s.sleep, bed: a.bed, wake: a.wake } }));
  athleteStore.update((s) => ({ ...s, bodyGoal: Number(a.weight) || null }));
  moneyStore.update((s) => ({ ...s, dailyBudget: a.daily, monthBudget: a.monthly }));
  familyStore.update((s) => {
    const me = s.people[0] ?? { id: "me", name, role: "Me", tone: a.tone as Tone, look: LOOKS[0] };
    return {
      ...s,
      people: [
        { ...me, name, tone: a.tone as Tone },
        ...a.people.filter((p) => p.name.trim()).map((p) => {
          const old = s.people.find((x) => x.id === p.id);
          return { ...(old ?? {}), id: p.id, name: p.name.trim(), role: p.role.trim(), tone: p.tone, look: LOOKS[p.look] ?? LOOKS[0] };
        }),
      ],
    };
  });
  const p = activeProfile();
  renameProfile(p.id, name);
  try {
    const list = JSON.parse(localStorage.getItem("dp_profiles") || "[]") as Profile[];
    if (list.length) localStorage.setItem("dp_profiles", JSON.stringify(list.map((x) => (x.id === p.id ? { ...x, tone: a.tone } : x))));
  } catch {
    /* fine */
  }
  localStorage.setItem(ns("dp_currency"), a.currency);
  localStorage.setItem(ns(SETUP_KEY), "1");
}

export default function Setup({ first, onClose }: { first: boolean; onClose?: () => void }) {
  const [a, setA] = useState<Answers>(() => initial(first));
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
    document.getElementById("dp-setup")?.scrollTo({ top: 0 });
  };
  const finish = () => {
    apply(a, first);
    location.hash = "today";
    location.reload();
  };
  const last = step === STEPS.length - 1;
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((x) => ({ ...x, [k]: v }));

  if (typeof document === "undefined") return null;
  return createPortal(
    <div id="dp-setup" className="dl-scroll fixed inset-0 z-[70] overflow-y-auto" style={{ background: "var(--dl-bg)" }}>
      <div className="mx-auto flex min-h-full max-w-[680px] flex-col px-4 pt-6 pb-10 sm:pt-12">
        <div className="mb-6 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <button
              key={s.k}
              onClick={() => go(i)}
              className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-[12px] font-semibold transition-colors"
              style={{ background: i === step ? "var(--dl-primary)" : i < step ? "var(--dl-primary-soft)" : "var(--dl-surface)", color: i === step ? "#fff" : i < step ? "var(--dl-primary)" : "var(--dl-ink-3)", boxShadow: "var(--dl-shadow)" }}
              aria-current={i === step}
            >
              <s.Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden truncate sm:inline">{s.k}</span>
            </button>
          ))}
        </div>

        <div className="dl-card relative overflow-hidden p-6 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: 30 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 * dir }} transition={{ duration: 0.25 }}>
              {step === 0 && <You a={a} set={set} first={first} />}
              {step === 1 && <Habits a={a} set={set} />}
              {step === 2 && <Goals a={a} set={set} />}
              {step === 3 && <Health a={a} set={set} />}
              {step === 4 && <Money a={a} set={set} />}
              {step === 5 && <Family a={a} set={set} />}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-5 flex items-center gap-2">
          {step > 0 ? (
            <button className="dl-btn dl-btn-ghost h-11" onClick={() => go(step - 1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          ) : (
            onClose && (
              <button className="dl-btn dl-btn-ghost h-11" onClick={onClose}>
                Cancel
              </button>
            )
          )}
          <div className="flex-1" />
          {!last && (
            <button className="dl-btn dl-btn-ghost h-11" onClick={() => go(step + 1)}>
              Skip
            </button>
          )}
          <button className="dl-btn dl-btn-primary h-11 px-6" onClick={() => (last ? finish() : go(step + 1))}>
            {last ? (first ? "Open my planner" : "Save") : "Next"} {!last && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
        {first && step === 0 && syncConfigured() && (
          <div className="dl-card mt-5 p-5">
            <p className="mb-2 text-[14px] font-semibold">Already set up on another device? Sign in and it comes over.</p>
            <SyncPanel compact />
          </div>
        )}
        {first && step === 0 && (
          <button className="mt-4 self-center text-[12.5px] text-[var(--dl-ink-3)] hover:text-[var(--dl-primary)]" onClick={finish}>
            Skip all of it and start with an empty planner
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

type Part = { a: Answers; set: <K extends keyof Answers>(k: K, v: Answers[K]) => void };

function Head({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <div className="mb-6">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--dl-ink-3)] uppercase">{eyebrow}</p>
      <h1 className="dl-display mt-1 text-[38px] leading-[1.02] sm:text-[46px]">{title}</h1>
      <p className="mt-2 text-[14px] text-[var(--dl-ink-2)]">{sub}</p>
    </div>
  );
}

function You({ a, set, first }: Part & { first: boolean }) {
  return (
    <>
      <Head eyebrow={first ? "Welcome" : "Edit setup"} title={first ? "Let's make it yours" : "Your planner"} sub="Six short steps. Skip any of them, and change all of it later from your initial in the left rail." />
      <div className="space-y-5">
        <Field label="What should the planner call you?">
          <input autoFocus className="dl-input h-12 text-[16px]" value={a.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" />
        </Field>
        <Field label="Your colour">
          <ToneRow value={a.tone as Tone} onChange={(t) => set("tone", t)} />
        </Field>
      </div>
    </>
  );
}

function Habits({ a, set }: Part) {
  const [custom, setCustom] = useState({ name: "", goal: "", icon: "leaf" as HabitIcon });
  const patch = (id: string, p: Partial<HabitPick>) => set("habits", a.habits.map((h) => (h.id === id ? { ...h, ...p } : h)));
  return (
    <>
      <Head eyebrow="Step 2" title="Daily habits" sub="Pick the ones you want to tick each day. Change the name or the target to fit you." />
      <div className="space-y-2">
        {a.habits.map((h) => {
          const I = ICONS[h.icon];
          return (
            <div key={h.id} className="flex items-center gap-3 rounded-2xl p-2.5" style={{ background: h.on ? TONE[h.tone].soft : "var(--dl-surface-2)" }}>
              <button className="dl-check" data-on={h.on} onClick={() => patch(h.id, { on: !h.on })} aria-label={`Use ${h.name}`}>
                {h.on && <Check className="h-3 w-3" strokeWidth={3.2} />}
              </button>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: TONE[h.tone].bg }}>
                <I className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex gap-2">
                  <input className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold outline-none" value={h.name} onChange={(e) => patch(h.id, { name: e.target.value })} aria-label="Habit name" />
                  <input className="w-28 bg-transparent text-right text-[13px] text-[var(--dl-ink-2)] outline-none" value={h.goal} onChange={(e) => patch(h.id, { goal: e.target.value })} aria-label="Target" />
                </div>
                {AUTO[h.id] && <p className="text-[11px] text-[var(--dl-ink-3)]">{AUTO[h.id]}</p>}
              </div>
              {!PRESETS.some((p) => p.id === h.id) && (
                <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => set("habits", a.habits.filter((x) => x.id !== h.id))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <form
        className="mt-4 space-y-2 rounded-2xl border border-dashed p-3"
        style={{ borderColor: "var(--dl-line-2)" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!custom.name.trim()) return;
          const tones: Tone[] = ["coral", "blue", "green", "violet", "sun", "pink"];
          set("habits", [...a.habits, { id: uid(), name: custom.name.trim(), goal: custom.goal.trim(), icon: custom.icon, tone: tones[a.habits.length % tones.length], on: true }]);
          setCustom({ name: "", goal: "", icon: "leaf" });
        }}
      >
        <div className="flex gap-2">
          <input className="dl-input h-10 min-w-0 flex-1" placeholder="Your own habit, like Stretch or No sugar" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
          <input className="dl-input h-10 w-28" placeholder="Target" value={custom.goal} onChange={(e) => setCustom({ ...custom, goal: e.target.value })} />
        </div>
        <div className="flex items-center gap-1.5">
          {(Object.keys(ICONS) as HabitIcon[]).map((k) => {
            const I = ICONS[k];
            return (
              <button key={k} type="button" onClick={() => setCustom({ ...custom, icon: k })} className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: custom.icon === k ? "var(--dl-primary-soft)" : "var(--dl-surface-2)", color: custom.icon === k ? "var(--dl-primary)" : "var(--dl-ink-3)" }} aria-label={k}>
                <I className="h-4 w-4" />
              </button>
            );
          })}
          <button className="dl-btn dl-btn-ghost dl-btn-sm ml-auto" disabled={!custom.name.trim()}>
            <Plus className="h-3.5 w-3.5" /> Add habit
          </button>
        </div>
      </form>
      <div className="mt-5 flex items-center gap-3">
        <span className="text-[13px] font-semibold">Focus sessions a day</span>
        <input type="number" min={1} max={12} className="dl-input h-10 w-20" value={a.focus} onChange={(e) => set("focus", Number(e.target.value) || 1)} />
        <span className="text-[12px] text-[var(--dl-ink-3)]">25 minutes each, on Today</span>
      </div>
    </>
  );
}

function Goals({ a, set }: Part) {
  const blank = (): GoalPick => ({ id: uid(), name: "", why: "", due: "", steps: "", tone: (["green", "violet", "sky", "coral", "sun"] as Tone[])[a.goals.length % 5], habits: [] });
  const goals = a.goals.length ? a.goals : [];
  const patch = (id: string, p: Partial<GoalPick>) => set("goals", goals.map((g) => (g.id === id ? { ...g, ...p } : g)));
  const habits = a.habits.filter((h) => h.on);
  return (
    <>
      <Head eyebrow="Step 3" title="Goals for this year" sub="Each goal becomes a flag on the Plans mountain. Its steps move the flag up as you tick them." />
      <div className="space-y-4">
        {goals.map((g, i) => (
          <div key={g.id} className="space-y-3 rounded-2xl bg-[var(--dl-surface-2)] p-4">
            <div className="flex items-center gap-2">
              <span className="dl-display w-6 text-[24px] leading-none text-[var(--dl-ink-3)]">{i + 1}</span>
              <input className="dl-input h-11 min-w-0 flex-1 text-[15px] font-semibold" placeholder="Run a half marathon" value={g.name} onChange={(e) => patch(g.id, { name: e.target.value })} />
              <button aria-label="Remove goal" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => set("goals", goals.filter((x) => x.id !== g.id))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px]">
              <input className="dl-input" placeholder="Why it matters" value={g.why} onChange={(e) => patch(g.id, { why: e.target.value })} />
              <input type="date" className="dl-input" value={g.due} onChange={(e) => patch(g.id, { due: e.target.value })} aria-label="By when" />
            </div>
            <textarea className="dl-input text-[13.5px]" rows={3} placeholder={g.keep ? "Add more steps, one per line" : "Steps, one per line"} value={g.steps} onChange={(e) => patch(g.id, { steps: e.target.value })} />
            {g.keep && !!g.keep.milestones.length && <p className="text-[11.5px] text-[var(--dl-ink-3)]">Has {g.keep.milestones.length} steps already. Edit them on the Plans page.</p>}
            {!!habits.length && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11.5px] text-[var(--dl-ink-3)]">Fed by</span>
                {habits.map((h) => {
                  const on = g.habits.includes(h.id);
                  return (
                    <button key={h.id} className="dl-chip h-7 px-2.5" style={{ background: on ? TONE[h.tone].ink : TONE[h.tone].soft, color: on ? "#fff" : TONE[h.tone].ink }} onClick={() => patch(g.id, { habits: on ? g.habits.filter((x) => x !== h.id) : [...g.habits, h.id] })}>
                      {h.name}
                    </button>
                  );
                })}
              </div>
            )}
            <ToneRow value={g.tone} onChange={(t) => patch(g.id, { tone: t })} />
          </div>
        ))}
      </div>
      <button className="dl-btn dl-btn-ghost mt-4 w-full" onClick={() => set("goals", [...goals, blank()])}>
        <Plus className="h-4 w-4" /> {goals.length ? "Another goal" : "Add a goal"}
      </button>
    </>
  );
}

function Health({ a, set }: Part) {
  return (
    <>
      <Head eyebrow="Step 4" title="Health targets" sub="The numbers Health and Today measure you against." />
      {isApp() && <HcAllow />}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Glasses of water a day">
          <input type="number" min={1} className="dl-input" value={a.water} onChange={(e) => set("water", Number(e.target.value) || 1)} />
        </Field>
        <Field label="Steps a day">
          <input type="number" step={500} className="dl-input" value={a.steps} onChange={(e) => set("steps", Number(e.target.value) || 1000)} />
        </Field>
        <Field label="Usual bedtime">
          <input type="time" className="dl-input" value={toHHMM(a.bed)} onChange={(e) => set("bed", toMin(e.target.value))} />
        </Field>
        <Field label="Usual wake up">
          <input type="time" className="dl-input" value={toHHMM(a.wake)} onChange={(e) => set("wake", toMin(e.target.value))} />
        </Field>
        <Field label="Goal weight in kg (optional)">
          <input type="number" step="0.1" className="dl-input" value={a.weight} onChange={(e) => set("weight", e.target.value)} placeholder="Leave empty to skip" />
        </Field>
      </div>
    </>
  );
}

function HcAllow() {
  const [msg, setMsg] = useState("");
  return (
    <div className="mb-5 rounded-2xl bg-[var(--dl-surface-2)] p-3.5 text-[13px]">
      <p className="font-semibold">Read your watch and scale</p>
      <p className="mt-1 text-[var(--dl-ink-2)]">Steps, sleep and heart rate from your watch, weight and body fat from your scale, through Health Connect. Read only.</p>
      <button className="dl-btn dl-btn-primary dl-btn-sm mt-2" onClick={async () => setMsg((await syncHealth(true).catch(() => ({ message: "Health Connect didn't answer. You can do this later on the Health page." }))).message)}>
        Allow Health Connect
      </button>
      {msg && <p className="mt-2 text-[12px] text-[var(--dl-primary)]">{msg}</p>}
    </div>
  );
}

function Money({ a, set }: Part) {
  return (
    <>
      <Head eyebrow="Step 5" title="Money" sub="A day budget for Today, a month budget for the Money page. Bills and savings jars you add there." />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Currency">
          <select className="dl-input dl-select" value={a.currency} onChange={(e) => set("currency", e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c.trim()}
              </option>
            ))}
          </select>
        </Field>
        <div />
        <Field label="Spending a day">
          <input type="number" className="dl-input" value={a.daily} onChange={(e) => set("daily", Number(e.target.value) || 0)} />
        </Field>
        <Field label="Spending a month">
          <input type="number" className="dl-input" value={a.monthly} onChange={(e) => set("monthly", Number(e.target.value) || 0)} />
        </Field>
      </div>
    </>
  );
}

function Family({ a, set }: Part) {
  const patch = (id: string, p: Partial<PersonPick>) => set("people", a.people.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <>
      <Head eyebrow="Step 6" title="Who lives with you" sub="For whose turn it is, the shared lists and the chore wheel on the Family page. You're already in." />
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-3">
          <Avatar p={{ id: "me", name: a.name || "You", role: "Me", tone: a.tone as Tone, look: LOOKS[0] }} size={40} />
          <p className="text-[14px] font-semibold">{a.name || "You"}</p>
        </div>
        {a.people.map((p) => (
          <div key={p.id} className="space-y-2 rounded-2xl bg-[var(--dl-surface-2)] p-3">
            <div className="flex items-center gap-2">
              <Avatar p={{ id: p.id, name: p.name, role: p.role, tone: p.tone, look: LOOKS[p.look] }} size={40} />
              <input className="dl-input h-10 min-w-0 flex-1" placeholder="Name" value={p.name} onChange={(e) => patch(p.id, { name: e.target.value })} />
              <input className="dl-input h-10 w-28" placeholder="Mum, brother" value={p.role} onChange={(e) => patch(p.id, { role: e.target.value })} />
              <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => set("people", a.people.filter((x) => x.id !== p.id))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LOOKS.map((l, i) => (
                <button key={i} onClick={() => patch(p.id, { look: i })} className="rounded-full" style={{ outline: p.look === i ? "2px solid var(--dl-ink)" : "none", outlineOffset: 2 }} aria-label={`Face ${i + 1}`}>
                  <Avatar p={{ id: "x", name: "", role: "", tone: p.tone, look: l }} size={30} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button className="dl-btn dl-btn-ghost mt-4 w-full" onClick={() => set("people", [...a.people, { id: uid(), name: "", role: "", tone: (["coral", "sun", "violet", "green", "sky"] as Tone[])[a.people.length % 5], look: (a.people.length + 1) % LOOKS.length }])}>
        <Plus className="h-4 w-4" /> Add someone
      </button>
      <p className="mt-4 text-[12px] text-[var(--dl-ink-3)]">Want them to have their own planner too? After this, open your initial in the left rail and set one up for them.</p>
    </>
  );
}
