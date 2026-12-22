"use client";

/**
 * Hevy, the free way. Hevy's API needs Hevy Pro, so the planner uses the
 * two routes every Hevy account has:
 *
 *   1. Health Connect (Android app): Hevy writes each finished workout there
 *      and native.ts reads it. That gives the time and the length, not the
 *      exercises or the sets.
 *   2. Hevy's own CSV export (Settings, Export and Import Data, Export
 *      Workouts): one row per set. Importing it here gives every exercise,
 *      set, weight and rep, and replaces the Health Connect copy of the same
 *      workout.
 */
import { athleteStore, iso, sameWorkout, type Session, type Sport } from "./data/extra";
import { ns } from "./profile";

const LAST = "dp_hevy_last";

/** A CSV line splitter that understands quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "22 Dec 2025, 08:00" (Hevy's format), or anything Date can read. */
function when(s: string): Date | null {
  const m = s.trim().match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})/);
  if (m) {
    const mo = MONTHS.indexOf(m[2].toLowerCase());
    if (mo >= 0) return new Date(Number(m[3]), mo, Number(m[1]), Number(m[4]), Number(m[5]));
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const CARDIO: [RegExp, Sport][] = [
  [/run|treadmill|jog/i, "run"],
  [/cycl|bike|spin/i, "ride"],
  [/swim/i, "swim"],
  [/walk|hike|stair/i, "walk"],
  [/yoga|stretch|mobility/i, "yoga"],
];

export interface HevyImport {
  workouts: number;
  sets: number;
  replaced: number;
}

export function parseHevyCsv(text: string): Session[] {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  const head = rows.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
  const col = (n: string) => head.indexOf(n);
  const c = {
    title: col("title"),
    start: col("start_time"),
    end: col("end_time"),
    ex: col("exercise_title"),
    type: col("set_type"),
    kg: col("weight_kg"),
    lbs: col("weight_lbs"),
    reps: col("reps"),
    km: col("distance_km"),
    miles: col("distance_miles"),
    rpe: col("rpe"),
  };
  if (c.start < 0 || c.ex < 0) throw new Error("This doesn't look like a Hevy workouts export. In Hevy: Settings, Export and Import Data, Export Workouts.");
  const num = (r: string[], i: number) => (i >= 0 && r[i] !== undefined && r[i] !== "" && !Number.isNaN(Number(r[i])) ? Number(r[i]) : 0);
  const groups = new Map<string, string[][]>();
  rows.forEach((r) => {
    const k = `${r[c.start]}|${r[c.title] ?? ""}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  });
  const out: Session[] = [];
  groups.forEach((rs) => {
    const start = when(rs[0][c.start]);
    if (!start) return;
    const end = c.end >= 0 ? when(rs[0][c.end]) : null;
    const work = rs.filter((r) => (r[c.type] ?? "").toLowerCase() !== "warmup");
    const kg = (r: string[]) => (c.kg >= 0 ? num(r, c.kg) : num(r, c.lbs) * 0.4536);
    const volume = Math.round(work.reduce((n, r) => n + kg(r) * num(r, c.reps), 0));
    const km = rs.reduce((n, r) => n + (c.km >= 0 ? num(r, c.km) : num(r, c.miles) * 1.609), 0);
    const rpes = work.map((r) => num(r, c.rpe)).filter(Boolean);
    const exercises = Array.from(new Set(rs.map((r) => r[c.ex]).filter(Boolean)));
    const cardio = CARDIO.find(([re]) => exercises.length > 0 && exercises.every((e) => re.test(e)));
    const title = (rs[0][c.title] || "Hevy workout").trim();
    out.push({
      id: `hevy-${start.getTime()}-${title}`,
      date: iso(start),
      start: start.toISOString(),
      sport: cardio ? cardio[1] : "lift",
      title,
      mins: end ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000)) : 0,
      km: km ? Math.round(km * 10) / 10 : undefined,
      effort: rpes.length ? Math.round(rpes.reduce((a, b) => a + b, 0) / rpes.length) : 6,
      source: "hevy",
      sets: work.length,
      volume: volume || undefined,
      detail: exercises.slice(0, 4).join(", ") + (exercises.length > 4 ? ` and ${exercises.length - 4} more` : ""),
    });
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Bring a Hevy export in. Workouts already imported are updated, not doubled. */
export function importHevyCsv(text: string): HevyImport {
  const list = parseHevyCsv(text);
  let replaced = 0;
  athleteStore.update((a) => {
    const ids = new Set(list.map((s) => s.id));
    const kept = a.sessions.filter((s) => {
      if (ids.has(s.id)) return false;
      // the Health Connect copy of a workout Hevy just gave us in full
      if (s.source === "health" && list.some((h) => sameWorkout(s, h))) {
        replaced++;
        return false;
      }
      return true;
    });
    return { ...a, sessions: [...kept, ...list].sort((x, y) => (x.start ?? x.date).localeCompare(y.start ?? y.date)).slice(-500) };
  });
  try {
    localStorage.setItem(ns(LAST), new Date().toISOString());
  } catch {
    /* fine */
  }
  return { workouts: list.length, sets: list.reduce((n, s) => n + (s.sets ?? 0), 0), replaced };
}

export function lastHevy(): string | null {
  try {
    return localStorage.getItem(ns(LAST));
  } catch {
    return null;
  }
}
