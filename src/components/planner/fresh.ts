"use client";

import { SEED as DAY_SEED, KEY as DAY_KEY } from "./store";
import { SEED as FAMILY_SEED } from "./data/family";
import type { Profile } from "./profile";

/**
 * A blank planner for a new person: no demo events, books or receipts,
 * just the habits and goals they will fill in themselves.
 */
/** Drawn faces to pick from for people in the household. */
export const LOOKS: { skin: string; hair: string; hairStyle: "bun" | "short" | "curly" | "grey"; shirt: string }[] = [
  { skin: "#c68b62", hair: "#1c1a24", hairStyle: "short", shirt: "#3451e8" },
  { skin: "#e8b48f", hair: "#2b1d16", hairStyle: "bun", shirt: "#e5486a" },
  { skin: "#d9a07a", hair: "#3a2418", hairStyle: "curly", shirt: "#ffc53d" },
  { skin: "#efc6a8", hair: "#d9dbe4", hairStyle: "grey", shirt: "#7c5cff" },
  { skin: "#a8714f", hair: "#111111", hairStyle: "short", shirt: "#0e9f6e" },
  { skin: "#f1c9a5", hair: "#5a3a22", hairStyle: "bun", shirt: "#1d8fe1" },
];

export function freshData(name: string, tone: Profile["tone"]): Record<string, unknown> {
  const look = LOOKS[0];
  return {
    [DAY_KEY]: {
      ...DAY_SEED,
      name,
      blocks: [],
      tasks: [],
      notes: [],
      mood: null,
      focus: { done: 0, goal: 4, length: 25 },
      habits: DAY_SEED.habits.map((h) => ({ ...h, week: [false, false, false, false, false, false, false], streak: 0 })),
    },
    planner_calendar_v1: { events: [] },
    planner_plans_v1: { goals: [], trips: [], week: [], monthly: Array(12).fill(0) },
    planner_health_v1: {
      v: 1,
      water: { glasses: 0, goal: 8, last: 0 },
      workout: { name: "Today's workout", exercises: [] },
      trainedThisWeek: {},
      steps: { today: 0, goal: 8000, week: [0, 0, 0, 0, 0, 0, 0] },
      sleep: { bed: 23 * 60, wake: 7 * 60, nights: [0, 0, 0, 0, 0, 0, 0] },
      plate: { veg: 0, protein: 0, grains: 0, fruit: 0 },
      meals: [],
      bought: [],
    },
    planner_money_v1: { dailyBudget: 1000, monthBudget: 30000, jars: [], spends: [], bills: [], months: [] },
    planner_moneylog_v1: { days: {} },
    planner_family_v1: {
      ...FAMILY_SEED,
      wheel: ["Vacuum", "Laundry", "Bathroom", "Dusting", "Fridge clean", "Sheets"],
      people: [{ id: "me", name, role: "Me", tone, look }],
      rota: [],
      birthdays: [],
      friends: [],
      plants: [],
      chores: [],
      groceries: [],
      week: {},
    },
    planner_library_v1: {
      books: [],
      currentId: null,
      queue: [],
      goal: 12,
      readBefore: 0,
      pace: 20,
      pagesLog: Array(14).fill(0),
      heat: Array(84).fill(0),
      learn: { name: "", flag: "", lesson: 0, streak: 0, week: [false, false, false, false, false, false, false], doneToday: false, xp: 0, idx: 0, cards: [] },
    },
    planner_journal_v1: { v: 1, days: {}, entries: [], focusWeek: [0, 0, 0, 0, 0, 0, 0] },
    planner_review_v1: { reviews: [] },
    planner_weeklog_v1: { monday: "", tasks: [] },
    planner_athlete_v1: { body: [], bodyGoal: null, mornings: [], sessions: [], targets: { kcal: 2200, protein: 100, carbs: 260, fat: 65 }, fuel: { date: "", kcal: 0, protein: 0, carbs: 0, fat: 0 }, race: null },
  };
}
