"use client";

/**
 * A new day. The free template keeps everything as "today" forever; this
 * moves yesterday into history when the planner opens on a new date:
 *
 *   water, steps, workout sets, plate      start again at zero
 *   yesterday's steps and focus            go into this week's bars
 *   pages read                             the 14 and 84 day charts move on
 *   receipts                               go into the spending log
 *   mood and day notes                     are kept in the Journal
 *   done tasks                             are cleared, open ones stay
 *   today's timeline                       is filled from the Calendar
 *   plants and friends                     one day thirstier, one day longer
 *
 * A new week (Monday) also clears the week grids.
 */
import { getDay, update as updateDay, uid, type Block, type Tone } from "./store";
import { ns } from "./profile";
import { healthStore, sleepHours, type Muscle } from "./data/health";
import { libraryStore } from "./data/library";
import { moneyStore } from "./data/money";
import { journalStore } from "./data/journal";
import { familyStore } from "./data/family";
import { calendarStore, KIND_TONE } from "./data/calendar";
import { moneyLogStore, weekLogStore, iso } from "./data/extra";

const DAY = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monday = (d: Date) => {
  const m = midnight(d);
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
};
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Calendar events with a time that fall on this date become timeline blocks. */
export function blocksFor(date: Date): Block[] {
  const key = iso(date);
  const wd = date.getDay();
  return calendarStore
    .get()
    .events.filter((e) => e.start != null && e.end != null && !e.task && (e.date === key || (e.weekly && new Date(e.date + "T00:00:00").getDay() === wd && e.date <= key)))
    .map((e) => ({ id: uid(), title: e.title, start: e.start!, end: e.end!, tone: KIND_TONE[e.kind] as Tone, where: e.where }));
}

export function runRollover(now = new Date()) {
  const key = ns("dp_lastday");
  let last: string | null = null;
  try {
    last = localStorage.getItem(key);
    localStorage.setItem(key, iso(now));
  } catch {
    return;
  }
  if (!last || last === iso(now)) return;
  const lastDate = new Date(last + "T00:00:00");
  if (Number.isNaN(lastDate.getTime()) || lastDate > now) return;

  const gap = Math.round((midnight(now).getTime() - midnight(lastDate).getTime()) / DAY);
  const sameWeek = monday(now).getTime() === monday(lastDate).getTime();
  const li = (lastDate.getDay() + 6) % 7; // weekday index of the last day used
  const day = getDay();

  // Journal first, while yesterday's mood and notes are still there.
  journalStore.update((j) => {
    const days = { ...j.days };
    if (day.mood) days[last!] = { grat: days[last!]?.grat ?? [], mood: day.mood };
    const entries = day.notes.length
      ? [{ id: uid(), date: last!, title: "Day notes", text: day.notes.map((n) => `${n.at}  ${n.text}`).join("\n"), mood: day.mood ?? 3, tags: ["notes"] }, ...j.entries]
      : j.entries;
    const focusWeek = sameWeek ? j.focusWeek.map((v, i) => (i === li ? day.focus.done : v)) : [0, 0, 0, 0, 0, 0, 0];
    return { ...j, days, entries, focusWeek };
  });

  weekLogStore.update((w) => {
    const mon = iso(monday(lastDate));
    const tasks = w.monday === mon ? [...w.tasks] : [];
    tasks[li] = { done: day.tasks.filter((t) => t.done).length, all: day.tasks.length };
    return sameWeek ? { monday: mon, tasks } : { monday: iso(monday(now)), tasks: [] };
  });

  // Today: open tasks stay, the timeline comes from the Calendar.
  updateDay((s) => ({
    ...s,
    blocks: blocksFor(now),
    tasks: s.tasks.filter((t) => !t.done),
    notes: [],
    mood: null,
    focus: { ...s.focus, done: 0 },
    habits: s.habits.map((h) => {
      const keptStreak = gap === 1 && h.week[li];
      return { ...h, streak: keptStreak ? h.streak : 0, week: sameWeek ? h.week : [false, false, false, false, false, false, false] };
    }),
  }));

  healthStore.update((h) => {
    const trained = { ...(sameWeek ? h.trainedThisWeek : {}) } as Partial<Record<Muscle, string[]>>;
    if (sameWeek)
      h.workout.exercises
        .filter((e) => e.done >= e.sets)
        .flatMap((e) => e.muscles)
        .forEach((m) => (trained[m] = Array.from(new Set([...(trained[m] ?? []), SHORT[li]]))));
    const week = sameWeek ? h.steps.week.map((v, i) => (i === li ? h.steps.today : v)) : [0, 0, 0, 0, 0, 0, 0];
    const night = sleepHours(h.sleep.bed, h.sleep.wake);
    return {
      ...h,
      water: { ...h.water, glasses: 0 },
      steps: { ...h.steps, today: 0, week },
      workout: { ...h.workout, exercises: h.workout.exercises.map((e) => ({ ...e, done: 0 })) },
      trainedThisWeek: trained,
      plate: { veg: 0, protein: 0, grains: 0, fruit: 0 },
      sleep: { ...h.sleep, nights: [...h.sleep.nights, night].slice(-7) },
    };
  });

  libraryStore.update((l) => {
    const zeros = Array(Math.min(gap, 84)).fill(0);
    return {
      ...l,
      pagesLog: [...l.pagesLog, ...zeros].slice(-14),
      heat: [...l.heat, ...zeros].slice(-84),
      learn: {
        ...l.learn,
        doneToday: false,
        streak: gap === 1 && l.learn.doneToday ? l.learn.streak : 0,
        week: sameWeek ? l.learn.week : [false, false, false, false, false, false, false],
      },
    };
  });

  const m = moneyStore.get();
  if (m.spends.length) {
    moneyLogStore.update((log) => {
      const d = { ...(log.days[last!] ?? {}) };
      m.spends.forEach((x) => (d[x.cat] = (d[x.cat] ?? 0) + x.amount));
      return { days: { ...log.days, [last!]: d } };
    });
    moneyStore.update((s) => ({ ...s, spends: [] }));
  }

  familyStore.update((f) => ({
    ...f,
    plants: f.plants.map((p) => ({ ...p, since: p.since + gap })),
    friends: f.friends.map((x) => ({ ...x, last: x.last + gap })),
    week: sameWeek ? f.week : {},
  }));
}
