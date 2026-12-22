"use client";

/**
 * The Android app only: reads Health Connect (what the Noise watch and the
 * FitDays scale write there) and saves backups through the share sheet.
 * Read only: the app never writes to Health Connect. In a browser every
 * function here does nothing, so the laptop file is unchanged.
 */
import { Capacitor } from "@capacitor/core";
import { Health, type HealthDataType, type HealthSample } from "@capgo/capacitor-health";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { healthStore } from "./data/health";
import { athleteStore, iso, sameWorkout, type Sport } from "./data/extra";
import { backupName, downloadBackup, makeBackup, ns, activeId } from "./profile";

export const isApp = () => Capacitor.isNativePlatform();

/** An iPhone or iPad in Safari or from the home screen: no Health Connect, so the integration cards stay hidden. */
export const isIOS = () =>
  typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

const READ: HealthDataType[] = ["steps", "sleep", "heartRate", "restingHeartRate", "heartRateVariability", "weight", "bodyFat", "workouts"];
const LAST = "dp_hc_last";

export interface SyncResult {
  ok: boolean;
  message: string;
  got: string[];
}

export function lastSync(): string | null {
  try {
    return localStorage.getItem(ns(LAST));
  } catch {
    return null;
  }
}

const day = (d: string | Date) => iso(typeof d === "string" ? new Date(d) : d);
const ago = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
};

async function samples(dataType: HealthDataType, days: number): Promise<HealthSample[]> {
  try {
    const r = await Health.readSamples({ dataType, startDate: ago(days).toISOString(), endDate: new Date().toISOString(), limit: 500 });
    return r.samples ?? [];
  } catch {
    return [];
  }
}

/** Asleep minutes and bed/wake times for the night that ended this morning. */
function lastNight(list: HealthSample[]) {
  const since = new Date();
  since.setHours(since.getHours() - 20);
  const recent = list.filter((s) => new Date(s.endDate) >= since);
  if (!recent.length) return null;
  let mins = 0;
  let start = Infinity;
  let end = 0;
  recent.forEach((s) => {
    const a = new Date(s.startDate).getTime();
    const b = new Date(s.endDate).getTime();
    start = Math.min(start, a);
    end = Math.max(end, b);
    if (s.stages?.length) s.stages.forEach((st) => st.stage !== "awake" && st.stage !== "inBed" && (mins += (new Date(st.endDate).getTime() - new Date(st.startDate).getTime()) / 60000));
    else if (s.sleepState !== "awake" && s.sleepState !== "inBed") mins += (b - a) / 60000;
  });
  const toMin = (t: number) => {
    const d = new Date(t);
    return d.getHours() * 60 + d.getMinutes();
  };
  return { hours: Math.round((mins / 60) * 10) / 10, bed: toMin(start), wake: toMin(end) };
}

const SPORT: Partial<Record<string, Sport>> = { running: "run", runningTreadmill: "run", walking: "walk", hiking: "walk", cycling: "ride", bikingStationary: "ride", swimming: "swim", swimmingPool: "swim", swimmingOpenWater: "swim", yoga: "yoga", strengthTraining: "lift", traditionalStrengthTraining: "lift", functionalStrengthTraining: "lift", weightlifting: "lift" };

/** Ask for read access (first time shows Health Connect's own permission screen), then pull the last week in. */
const ON = "dp_hc_on";
/** Health Connect belongs to the phone's owner, so only the profile that allowed it reads it. */
export const healthOn = () => {
  try {
    return localStorage.getItem(ns(ON)) === "1";
  } catch {
    return false;
  }
};

export async function syncHealth(ask = false): Promise<SyncResult> {
  if (!isApp()) return { ok: false, message: "Health Connect works in the Android app only.", got: [] };
  if (!ask && !healthOn()) return { ok: false, message: "Tap Allow access to read Health Connect into this planner.", got: [] };
  const avail = await Health.isAvailable().catch(() => ({ available: false, reason: "unknown" }) as { available: boolean; reason?: string });
  if (!avail.available) return { ok: false, message: "Health Connect isn't available on this phone. Install or update Health Connect from the Play Store.", got: [] };
  const status = ask ? await Health.requestAuthorization({ read: READ }) : await Health.checkAuthorization({ read: READ });
  const allowed = new Set(status.readAuthorized);
  if (allowed.size) localStorage.setItem(ns(ON), "1");
  if (!allowed.size) return { ok: false, message: ask ? "No access given yet. Tap Allow access and switch on the data you want." : "Tap Allow access to connect Health Connect.", got: [] };
  const got: string[] = [];
  const today = iso(new Date());

  // Steps: one number per day for this week
  if (allowed.has("steps")) {
    try {
      const r = await Health.queryAggregated({ dataType: "steps", startDate: ago(7).toISOString(), endDate: new Date().toISOString(), bucket: "day", aggregation: "sum" });
      const mon = ago((new Date().getDay() + 6) % 7);
      healthStore.update((h) => {
        const week = [...h.steps.week];
        let todaySteps = h.steps.today;
        r.samples.forEach((b) => {
          const d = new Date(b.startDate);
          const v = Math.round(b.values?.sum ?? b.value ?? 0);
          if (day(d) === today) todaySteps = v;
          else if (d >= mon) week[(d.getDay() + 6) % 7] = v;
        });
        return { ...h, steps: { ...h.steps, today: todaySteps, week } };
      });
      got.push("steps");
    } catch {
      /* skip */
    }
  }

  // Morning check: sleep, resting heart rate, heart rate variability
  const morning: { sleep?: number; rhr?: number; hrv?: number } = {};
  if (allowed.has("sleep")) {
    const n = lastNight(await samples("sleep", 2));
    if (n && n.hours > 0) {
      morning.sleep = n.hours;
      healthStore.update((h) => ({ ...h, sleep: { ...h.sleep, bed: n.bed, wake: n.wake } }));
      got.push("sleep");
    }
  }
  if (allowed.has("restingHeartRate")) {
    const r = (await samples("restingHeartRate", 2)).sort((a, b) => a.endDate.localeCompare(b.endDate)).pop();
    if (r) {
      morning.rhr = Math.round(r.value);
      got.push("resting heart rate");
    }
  }
  if (!morning.rhr && allowed.has("heartRate")) {
    // no resting value: use the lowest reading overnight
    const since = new Date();
    since.setHours(since.getHours() - 14);
    const night = (await samples("heartRate", 1)).filter((s) => new Date(s.startDate) >= since).map((s) => s.value);
    if (night.length) {
      morning.rhr = Math.round(Math.min(...night));
      got.push("heart rate");
    }
  }
  if (allowed.has("heartRateVariability")) {
    const r = (await samples("heartRateVariability", 2)).sort((a, b) => a.endDate.localeCompare(b.endDate)).pop();
    if (r) {
      morning.hrv = Math.round(r.value);
      got.push("heart rate variability");
    }
  }
  if (Object.keys(morning).length)
    athleteStore.update((a) => {
      const old = a.mornings.find((x) => x.date === today);
      const m = { date: today, hrv: morning.hrv ?? old?.hrv ?? 0, rhr: morning.rhr ?? old?.rhr ?? 0, sleep: morning.sleep ?? old?.sleep ?? 0, sore: old?.sore ?? 2 };
      return { ...a, mornings: [...a.mornings.filter((x) => x.date !== today), m].sort((x, y) => x.date.localeCompare(y.date)).slice(-60) };
    });

  // Scale: weight and body fat, the last reading of each day
  if (allowed.has("weight")) {
    const w = await samples("weight", 30);
    const fat = allowed.has("bodyFat") ? await samples("bodyFat", 30) : [];
    if (w.length) {
      const byDay = new Map<string, { kg: number; fat?: number }>();
      [...w].sort((a, b) => a.endDate.localeCompare(b.endDate)).forEach((s) => byDay.set(day(s.endDate), { kg: Math.round(s.value * 10) / 10 }));
      fat.forEach((s) => {
        const e = byDay.get(day(s.endDate));
        if (e) e.fat = Math.round(s.value * 10) / 10;
      });
      athleteStore.update((a) => {
        const body = [...(a.body ?? [])];
        byDay.forEach((v, d) => {
          const i = body.findIndex((x) => x.date === d);
          const entry = { ...(i >= 0 ? body[i] : {}), date: d, kg: v.kg, ...(v.fat != null ? { fat: v.fat } : {}) };
          if (i >= 0) body[i] = entry;
          else body.push(entry);
        });
        return { ...a, body: body.sort((x, y) => x.date.localeCompare(y.date)).slice(-365) };
      });
      got.push(fat.length ? "weight and body fat" : "weight");
    }
  }

  // Workouts the watch (or Hevy) wrote to Health Connect
  if (allowed.has("workouts")) {
    try {
      const r = await Health.queryWorkouts({ startDate: ago(14).toISOString(), endDate: new Date().toISOString(), limit: 50 });
      const list = r.workouts ?? [];
      if (list.length) {
        athleteStore.update((a) => {
          const have = new Set(a.sessions.map((s) => s.id));
          const add = list
            .filter((w) => !have.has(`hc-${w.platformId ?? w.startDate}`))
            // a workout already in from the Hevy key has the sets; skip its Health Connect copy
            .filter((w) => !a.sessions.some((s) => sameWorkout(s, { start: w.startDate })))
            .map((w) => ({
              start: w.startDate,
              source: "health" as const,
              detail: `from ${w.sourceName ?? "Health Connect"}`,
              id: `hc-${w.platformId ?? w.startDate}`,
              date: day(w.startDate),
              sport: SPORT[w.workoutType] ?? "walk",
              title: w.workoutType.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()),
              mins: Math.round(w.duration / 60),
              km: w.totalDistance ? Math.round((w.totalDistance / 1000) * 10) / 10 : undefined,
              effort: 5,
            }));
          return add.length ? { ...a, sessions: [...a.sessions, ...add].sort((x, y) => x.date.localeCompare(y.date)) } : a;
        });
        got.push("workouts");
      }
    } catch {
      /* skip */
    }
  }

  try {
    localStorage.setItem(ns(LAST), new Date().toISOString());
  } catch {
    /* fine */
  }
  return { ok: true, message: got.length ? `Brought in ${got.join(", ")}.` : "Connected, but Health Connect had nothing new for the last few days.", got };
}

export const openHealthSettings = () => Health.openHealthConnectSettings().catch(() => undefined);

/** Save a backup: a download in the browser, the share sheet in the app. */
export async function saveBackup(id = activeId()) {
  if (!isApp()) return downloadBackup(id);
  const b = makeBackup(id);
  await shareFile(backupName(b), JSON.stringify(b));
}

/** In the app a download link does nothing, so backups go out through the share sheet. */
export async function shareFile(name: string, text: string) {
  const safe = name.replace(/[^a-z0-9 ._]/gi, "_");
  const r = await Filesystem.writeFile({ path: safe, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: name, files: [r.uri], dialogTitle: "Save or send your planner backup" });
}
