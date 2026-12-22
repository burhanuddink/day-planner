"use client";

/**
 * Live sync between the laptop (the web address) and the phone (the app),
 * through Firebase on the free plan. Each signed in account keeps its
 * planners under users/{uid}, which only that account can read or write:
 *
 *   users/{uid}                    the list of profiles (you and family)
 *   users/{uid}/profiles/{id}      one planner: every storage key as text,
 *                                  with the time it last changed
 *
 * The planner keeps working from local storage offline; changes go up when
 * there is a connection, and the newer copy of each key wins. Things that
 * belong to one device (Health Connect switch, theme) stay on the device.
 */
import { initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { connectFirestoreEmulator, doc, getDoc, getFirestore, onSnapshot, setDoc, type Firestore, type Unsubscribe } from "firebase/firestore";
import { FIREBASE_CONFIG } from "./firebaseConfig";
import { STORES } from "./kv";
import { KEY as DAY_KEY, reloadDay } from "./store";
import { activeId, keysOf, ns, profiles, type Profile } from "./profile";

const LOCAL_ONLY = ["dp_hc_on", "dp_hc_last", "dp_sync_meta", "planner_notes_shown", "planner_theme", "dp_theme"];
const META = "dp_sync_meta";

type Meta = Record<string, { t: number; h: string }>;
type Remote = Record<string, { v: string; t: number }>;

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let user: User | null = null;
let unsub: Unsubscribe | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let status: { state: "off" | "signed-out" | "syncing" | "synced" | "offline" | "error"; at?: number; email?: string; note?: string } = { state: "off" };
const listeners = new Set<() => void>();
let firstSnap: (() => void) | null = null;
export const firstSync = new Promise<void>((r) => (firstSnap = r));

const emit = (s: Partial<typeof status>) => {
  status = { ...status, ...s };
  listeners.forEach((l) => l());
};
export const syncStatus = () => status;
export const onSync = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const syncConfigured = () => !!FIREBASE_CONFIG?.apiKey;

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}.${h >>> 0}`;
};
const bare = (k: string, id: string) => (id === "me" ? k : k.slice(`p_${id}__`.length));
const readMeta = (): Meta => {
  try {
    return JSON.parse(localStorage.getItem(ns(META)) || "{}");
  } catch {
    return {};
  }
};
const writeMeta = (m: Meta) => localStorage.setItem(ns(META), JSON.stringify(m));

/** Every key of the open planner that should travel, with its text. */
function localKeys(): Record<string, string> {
  const id = activeId();
  const out: Record<string, string> = {};
  keysOf(id).forEach((full) => {
    const k = bare(full, id);
    if (LOCAL_ONLY.includes(k)) return;
    const v = localStorage.getItem(full);
    if (v != null) out[k] = v;
  });
  return out;
}

/** Spot what changed here since the last look, by comparing each key's text. */
function scan(): string[] {
  const m = readMeta();
  const now = Date.now();
  const dirty: string[] = [];
  Object.entries(localKeys()).forEach(([k, v]) => {
    const h = hash(v);
    if (m[k]?.h !== h) {
      m[k] = { t: now, h };
      dirty.push(k);
    }
  });
  writeMeta(m);
  return dirty;
}

function profileDoc() {
  return doc(db!, "users", user!.uid, "profiles", activeId());
}

async function push(keys?: string[]) {
  if (!db || !user) return;
  const local = localKeys();
  const m = readMeta();
  const send = (keys ?? Object.keys(local)).filter((k) => local[k] != null);
  if (!send.length) return;
  const keysField: Remote = {};
  const now = Date.now();
  send.forEach((k) => {
    // a key stamped 0 (account wins on sign in) that the account doesn't have yet goes up as new
    if (!m[k]?.t) m[k] = { t: now, h: hash(local[k]) };
    keysField[k] = { v: local[k], t: m[k].t };
  });
  writeMeta(m);
  try {
    emit({ state: "syncing" });
    await setDoc(profileDoc(), { keys: keysField }, { merge: true });
    await setDoc(doc(db, "users", user.uid), { profiles: profiles() }, { merge: true });
    emit({ state: navigator.onLine ? "synced" : "offline", at: Date.now() });
  } catch (e) {
    emit({ state: "error", note: e instanceof Error ? e.message : String(e) });
  }
}

const schedule = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    const dirty = scan();
    if (dirty.length) void push(dirty);
  }, 1200);
};

/** Write remote keys that are newer than ours into storage and refresh the stores. */
function apply(remote: Remote) {
  const m = readMeta();
  const id = activeId();
  let setupArrived = false;
  Object.entries(remote).forEach(([k, r]) => {
    if (LOCAL_ONLY.includes(k)) return;
    // take the account's copy when it is newer, or when this device has no copy at all
    if (localStorage.getItem(ns(k, id)) != null && (m[k]?.t ?? 0) >= r.t) return;
    if (k === "dp_setup" && localStorage.getItem(ns(k, id)) !== "1") setupArrived = true;
    localStorage.setItem(ns(k, id), r.v);
    m[k] = { t: r.t, h: hash(r.v) };
    if (k === DAY_KEY) reloadDay();
    else STORES[k]?.reload();
  });
  writeMeta(m);
  if (setupArrived) location.reload(); // the planner was set up on the other device
}

function listen() {
  unsub?.();
  unsub = onSnapshot(
    profileDoc(),
    (snap) => {
      const keys = (snap.data()?.keys ?? {}) as Remote;
      if (!snap.metadata.hasPendingWrites) apply(keys);
      // anything here that the account doesn't have yet, or that is newer, goes up
      const m = readMeta();
      const local = localKeys();
      const up = Object.keys(local).filter((k) => !keys[k] || (m[k]?.t ?? 0) > keys[k].t);
      if (up.length) void push(up);
      else emit({ state: snap.metadata.fromCache ? "offline" : "synced", at: Date.now() });
      firstSnap?.();
      firstSnap = null;
    },
    (e) => emit({ state: "error", note: e.message }),
  );
}

let unsubProfiles: Unsubscribe | null = null;

/** Profiles made on the other device appear here too, live. */
function watchProfiles() {
  unsubProfiles?.();
  unsubProfiles = onSnapshot(doc(db!, "users", user!.uid), (snap) => addProfiles((snap.data()?.profiles ?? []) as Profile[]), () => {});
}

function addProfiles(remote: Profile[]) {
  if (!remote.length) return;
  const local = profiles();
  const merged = [...local, ...remote.filter((r) => !local.some((l) => l.id === r.id))];
  if (merged.length !== local.length) localStorage.setItem("dp_profiles", JSON.stringify(merged));
}

export function startSync() {
  if (typeof window === "undefined" || app || !syncConfigured()) {
    if (!syncConfigured()) firstSnap?.();
    return;
  }
  app = initializeApp(FIREBASE_CONFIG!);
  db = getFirestore(app);
  // local testing only: a page can ask for the Firebase emulators before the planner starts
  const emu = (globalThis as { __DP_EMULATOR__?: string }).__DP_EMULATOR__;
  if (emu) {
    connectAuthEmulator(getAuth(app), `http://${emu}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emu, 8080);
  }
  scan(); // note local changes made while signed out
  window.addEventListener("dp-change", schedule);
  window.addEventListener("online", schedule);
  setInterval(schedule, 15_000); // catches direct writes (setup, restore, rollover)
  onAuthStateChanged(getAuth(app), async (u) => {
    user = u;
    if (!u) {
      unsub?.();
      unsubProfiles?.();
      emit({ state: "signed-out", email: undefined });
      firstSnap?.();
      firstSnap = null;
      return;
    }
    emit({ state: "syncing", email: u.email ?? undefined });
    const first = await getDoc(doc(db!, "users", u.uid)).catch(() => null);
    addProfiles((first?.data()?.profiles ?? []) as Profile[]);
    listen();
    watchProfiles();
  });
  setTimeout(() => (firstSnap?.(), (firstSnap = null)), 5000); // never hold the planner back for long
}

/**
 * Sign in on a device. If this device already has a planner and the account
 * has one too, `keep` says which wins: "account" takes the synced one,
 * "device" sends this device's up.
 */
export async function signIn(email: string, password: string, create: boolean, keep: "account" | "device" = "account") {
  if (!app) startSync();
  const auth = getAuth(app!);
  const cred = create ? await createUserWithEmailAndPassword(auth, email, password) : await signInWithEmailAndPassword(auth, email, password);
  user = cred.user;
  if (create) keep = "device"; // a brand new account has nothing to keep, so this device's planner goes up
  if (keep === "device") {
    // stamp every local key as new, so they win over the account's copy
    const m = readMeta();
    const now = Date.now();
    Object.entries(localKeys()).forEach(([k, v]) => (m[k] = { t: now, h: hash(v) }));
    writeMeta(m);
  } else {
    const m = readMeta();
    Object.keys(m).forEach((k) => (m[k] = { ...m[k], t: 0 }));
    writeMeta(m);
  }
  return cred.user;
}

/** Does the account already hold a planner for this profile? */
export async function accountHasPlanner() {
  if (!db || !user) return false;
  const snap = await getDoc(profileDoc()).catch(() => null);
  return !!snap?.exists() && Object.keys(snap.data()?.keys ?? {}).length > 0;
}

export const resetPassword = (email: string) => sendPasswordResetEmail(getAuth(app!), email);
export const signOutSync = () => signOut(getAuth(app!));
