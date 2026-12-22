"use client";

import { registerStore } from "../kv";
import type { Cat } from "./money";

/**
 * Data the free template didn't have: the athlete side of Health (morning
 * check, every session, fuel and the race plan) and a spending log that
 * keeps each day's receipts once the day is over.
 */

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const rel = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};

// ── Athlete ─────────────────────────────────────────────────────────────

export type Sport = "run" | "ride" | "swim" | "lift" | "walk" | "yoga";

export interface Morning {
  date: string;
  hrv: number; // ms
  rhr: number; // resting heart rate, bpm
  sleep: number; // hours
  sore: number; // 1 fresh .. 5 very sore
}

export interface Session {
  id: string;
  date: string;
  sport: Sport;
  title: string;
  mins: number;
  km?: number;
  hr?: number; // average heart rate
  effort: number; // 1..10
  start?: string; // ISO start time, to spot the same workout from two sources
  source?: "hevy" | "health"; // where it came from; none = typed in
  sets?: number; // working sets (Hevy)
  volume?: number; // kg lifted: weight × reps over every set (Hevy)
  detail?: string; // exercises, short (Hevy)
}

/** Two sessions that start within 10 minutes of each other are the same workout. */
export const sameWorkout = (a: { start?: string }, b: { start?: string }) =>
  !!a.start && !!b.start && Math.abs(new Date(a.start).getTime() - new Date(b.start).getTime()) < 10 * 60_000;

export interface Fuel {
  date: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface RaceStep {
  id: string;
  text: string;
  done: boolean;
}

/** A weigh in, from a smart scale's app or typed in. */
export interface Weigh {
  date: string;
  kg: number;
  fat?: number; // body fat %
  muscle?: number; // muscle mass, kg
  water?: number; // body water %
}

export interface AthleteState {
  body: Weigh[];
  bodyGoal: number | null; // kg
  mornings: Morning[];
  sessions: Session[];
  targets: { kcal: number; protein: number; carbs: number; fat: number };
  fuel: Fuel;
  race: { name: string; date: string; goal: string; steps: RaceStep[] } | null;
}

const ATHLETE_SEED: AthleteState = {
  body: [
    { date: rel(-27), kg: 78.4, fat: 22.1, muscle: 33.0, water: 54.2 },
    { date: rel(-20), kg: 78.0, fat: 21.8, muscle: 33.1, water: 54.5 },
    { date: rel(-13), kg: 77.3, fat: 21.4, muscle: 33.3, water: 54.9 },
    { date: rel(-6), kg: 77.1, fat: 21.1, muscle: 33.4, water: 55.0 },
    { date: rel(-1), kg: 76.6, fat: 20.8, muscle: 33.5, water: 55.2 },
  ],
  bodyGoal: 74,
  mornings: [
    { date: rel(-6), hrv: 58, rhr: 54, sleep: 6.4, sore: 2 },
    { date: rel(-5), hrv: 62, rhr: 53, sleep: 7.3, sore: 2 },
    { date: rel(-4), hrv: 66, rhr: 52, sleep: 8.1, sore: 1 },
    { date: rel(-3), hrv: 51, rhr: 57, sleep: 5.8, sore: 3 },
    { date: rel(-2), hrv: 60, rhr: 54, sleep: 7.6, sore: 2 },
    { date: rel(-1), hrv: 63, rhr: 53, sleep: 6.9, sore: 2 },
  ],
  sessions: [
    { id: "a1", date: rel(-6), sport: "run", title: "Easy run", mins: 42, km: 7.1, hr: 142, effort: 4 },
    { id: "a2", date: rel(-5), sport: "lift", title: "Legs and core", mins: 50, effort: 6 },
    { id: "a3", date: rel(-4), sport: "ride", title: "Spin class", mins: 45, km: 19, hr: 150, effort: 7 },
    { id: "a4", date: rel(-3), sport: "yoga", title: "Mobility", mins: 25, effort: 2 },
    { id: "a5", date: rel(-2), sport: "run", title: "Tempo 3 by 2k", mins: 48, km: 9.2, hr: 161, effort: 8 },
    { id: "a6", date: rel(-1), sport: "swim", title: "Pool, easy", mins: 35, km: 1.6, hr: 128, effort: 4 },
  ],
  targets: { kcal: 2300, protein: 120, carbs: 280, fat: 70 },
  fuel: { date: iso(new Date()), kcal: 980, protein: 52, carbs: 118, fat: 31 },
  race: {
    name: "Riverside half marathon",
    date: "2027-03-14",
    goal: "Under 1:55",
    steps: [
      { id: "r1", text: "Long run up to 18k", done: false },
      { id: "r2", text: "Two tempo runs a week", done: true },
      { id: "r3", text: "Practise race breakfast", done: false },
      { id: "r4", text: "Gels every 40 minutes on long runs", done: false },
      { id: "r5", text: "Taper: halve the miles in the last 10 days", done: false },
    ],
  },
};

export const athleteStore = registerStore<AthleteState>("planner_athlete_v1", ATHLETE_SEED);

export const SPORTS: Record<Sport, { label: string; tone: "green" | "sky" | "blue" | "coral" | "sun" | "pink" }> = {
  run: { label: "Run", tone: "green" },
  ride: { label: "Ride", tone: "sun" },
  swim: { label: "Swim", tone: "sky" },
  lift: { label: "Lift", tone: "coral" },
  walk: { label: "Walk", tone: "blue" },
  yoga: { label: "Yoga", tone: "pink" },
};

/**
 * A readiness score from this morning's check against your own recent
 * average: higher heart rate variability and more sleep push it up, a
 * higher resting heart rate and soreness pull it down. 0..100.
 */
export function readiness(s: AthleteState, today = iso(new Date())) {
  const m = s.mornings.find((x) => x.date === today);
  if (!m) return null;
  const past = s.mornings.filter((x) => x.date < today).slice(-7);
  // a 0 means "not measured": the watch or the person left it out
  const hrvPast = past.filter((x) => x.hrv > 0);
  const rhrPast = past.filter((x) => x.rhr > 0);
  const hrvAvg = hrvPast.length ? hrvPast.reduce((n, x) => n + x.hrv, 0) / hrvPast.length : m.hrv;
  const rhrAvg = rhrPast.length ? rhrPast.reduce((n, x) => n + x.rhr, 0) / rhrPast.length : m.rhr;
  let score = 70;
  if (m.hrv > 0) score += ((m.hrv - hrvAvg) / Math.max(1, hrvAvg)) * 120;
  if (m.rhr > 0) score -= (m.rhr - rhrAvg) * 2.5;
  if (m.sleep > 0) score += (m.sleep - 7.5) * 6;
  score -= (m.sore - 2) * 6;
  const value = Math.round(Math.max(5, Math.min(99, score)));
  const word = value >= 75 ? "Ready to push" : value >= 55 ? "Steady day" : "Take it easy";
  const tip =
    value >= 75
      ? "Your body has recovered. A hard session or a long one fits today."
      : value >= 55
        ? "Train as planned, but keep the hard parts short."
        : "Recovery comes first: an easy walk, mobility, an early night.";
  return { value, word, tip, m, hrvAvg: Math.round(hrvAvg), rhrAvg: Math.round(rhrAvg) };
}

// ── Spending log ────────────────────────────────────────────────────────

export interface MoneyLog {
  days: Record<string, Partial<Record<Cat, number>>>;
}

function seedLog(): MoneyLog {
  // A lived-in month for the demo: a few receipts on each day so far.
  const days: MoneyLog["days"] = {};
  const now = new Date();
  const base: Record<Cat, number> = { food: 18, transport: 6, fun: 9, home: 0, health: 3, shopping: 7 };
  for (let d = 1; d < now.getDate(); d++) {
    const r = (k: number) => ((Math.sin(d * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
    const day: Partial<Record<Cat, number>> = {};
    (Object.keys(base) as Cat[]).forEach((c, k) => {
      const v = Math.round(base[c] * (0.3 + r(k) * 1.6));
      if (v) day[c] = v;
    });
    if (d === 1) day.home = 640;
    days[iso(new Date(now.getFullYear(), now.getMonth(), d))] = day;
  }
  return { days };
}

/** Tasks ticked on each earlier day of this week, so the weekly review counts real days. */
export interface WeekLog {
  monday: string;
  tasks: { done: number; all: number }[]; // Mon..Sun
}
export const weekLogStore = registerStore<WeekLog>("planner_weeklog_v1", { monday: "", tasks: [] });

/** Money spent on each day of the week so far, from the log. */
export function spentThisWeek(log: MoneyLog, now = new Date()) {
  const m = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  let n = 0;
  for (let d = new Date(m); d < new Date(now.getFullYear(), now.getMonth(), now.getDate()); d.setDate(d.getDate() + 1))
    Object.values(log.days[iso(d)] ?? {}).forEach((v) => (n += v ?? 0));
  return n;
}

export const moneyLogStore = registerStore<MoneyLog>("planner_moneylog_v1", seedLog());
