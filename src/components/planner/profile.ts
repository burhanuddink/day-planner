"use client";

/**
 * Profiles: one planner per person on the same device. The first profile
 * ("me") uses the plain storage keys, so nothing saved before profiles
 * existed is lost. Every other profile gets its own prefix.
 *
 * Nothing here talks to a server. Moving data between a laptop and a phone
 * is a backup file you save on one and open on the other.
 */

export interface Profile {
  id: string;
  name: string;
  tone: "blue" | "violet" | "coral" | "green" | "sky" | "sun" | "pink" | "ink";
}

const LIST = "dp_profiles";
const ACTIVE = "dp_active";
const hasWindow = () => typeof window !== "undefined";

function readList(): Profile[] {
  if (!hasWindow()) return [{ id: "me", name: "Me", tone: "blue" }];
  try {
    const raw = localStorage.getItem(LIST);
    const list = raw ? (JSON.parse(raw) as Profile[]) : [];
    if (list.length) return list;
  } catch {
    /* fall through */
  }
  return [{ id: "me", name: "Me", tone: "blue" }];
}

export function profiles(): Profile[] {
  return readList();
}

export function activeId(): string {
  if (!hasWindow()) return "me";
  try {
    const id = localStorage.getItem(ACTIVE) || "me";
    return readList().some((p) => p.id === id) ? id : "me";
  } catch {
    return "me";
  }
}

export function activeProfile(): Profile {
  const id = activeId();
  return readList().find((p) => p.id === id) ?? readList()[0];
}

/** The storage key for this profile. */
export function ns(key: string, id = activeId()) {
  return id === "me" ? key : `p_${id}__${key}`;
}

function saveList(list: Profile[]) {
  localStorage.setItem(LIST, JSON.stringify(list));
}

/** Every storage key that belongs to a profile. */
export function keysOf(id: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || k === LIST || k === ACTIVE) continue;
    const mine = id === "me" ? !k.startsWith("p_") : k.startsWith(`p_${id}__`);
    if (mine) out.push(k);
  }
  return out;
}

const bare = (k: string, id: string) => (id === "me" ? k : k.slice(`p_${id}__`.length));

export function switchTo(id: string) {
  localStorage.setItem(ACTIVE, id);
  location.hash = "today";
  location.reload();
}

export function addProfile(name: string, tone: Profile["tone"], seed: Record<string, unknown> | null): string {
  const list = readList();
  if (!localStorage.getItem(LIST)) saveList(list); // keep "Me" in the list
  const id = Math.random().toString(36).slice(2, 8);
  saveList([...list, { id, name, tone }]);
  if (seed) Object.entries(seed).forEach(([k, v]) => localStorage.setItem(ns(k, id), JSON.stringify(v)));
  return id;
}

export function renameProfile(id: string, name: string) {
  saveList(readList().map((p) => (p.id === id ? { ...p, name } : p)));
}

export function removeProfile(id: string) {
  if (id === "me") return;
  keysOf(id).forEach((k) => localStorage.removeItem(k));
  saveList(readList().filter((p) => p.id !== id));
  if (activeId() === id) localStorage.setItem(ACTIVE, "me");
}

// ── Backup file ─────────────────────────────────────────────────────────

export interface Backup {
  app: "day-planner";
  version: 1;
  saved: string;
  profile: Profile;
  data: Record<string, string>;
}

export function makeBackup(id = activeId()): Backup {
  const data: Record<string, string> = {};
  keysOf(id).forEach((k) => {
    const v = localStorage.getItem(k);
    if (v != null) data[bare(k, id)] = v;
  });
  const profile = readList().find((p) => p.id === id) ?? { id, name: "Me", tone: "blue" };
  return { app: "day-planner", version: 1, saved: new Date().toISOString(), profile, data };
}

export const backupName = (b: Backup) => `planner ${b.profile.name.toLowerCase()} ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toLowerCase()}.json`;

export function downloadBackup(id = activeId()) {
  const b = makeBackup(id);
  const blob = new Blob([JSON.stringify(b)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = backupName(b);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function readBackup(text: string): Backup {
  const b = JSON.parse(text) as Backup;
  if (b?.app !== "day-planner" || typeof b.data !== "object") throw new Error("This file is not a planner backup.");
  return b;
}

/**
 * Restore a backup into a profile. "replace" wipes that profile first, so
 * the device ends up exactly like the one the file came from.
 */
export function restoreBackup(b: Backup, into: string | "new") {
  let id = into;
  if (into === "new") id = addProfile(b.profile.name, b.profile.tone, null);
  keysOf(id).forEach((k) => localStorage.removeItem(k));
  Object.entries(b.data).forEach(([k, v]) => localStorage.setItem(ns(k, id), v));
  return id;
}

// ── Currency ────────────────────────────────────────────────────────────

export const CURRENCIES = ["₹", "$", "£", "€", "AED "];

export function readCurrency(): string {
  if (!hasWindow()) return "₹";
  try {
    return localStorage.getItem(ns("dp_currency")) ?? "₹";
  } catch {
    return "₹";
  }
}

export function setCurrency(c: string) {
  localStorage.setItem(ns("dp_currency"), c);
  location.reload();
}
