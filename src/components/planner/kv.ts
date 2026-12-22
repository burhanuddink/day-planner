"use client";

import { useSyncExternalStore } from "react";
import { ns } from "./profile";

/**
 * A tiny localStorage-backed store. Every page keeps its own slice:
 *
 *   const health = createStore("planner_health_v1", SEED);
 *   const s = health.use();            // null during server render
 *   health.update((s) => ({ ...s, ... }));
 */
export function createStore<T>(key: string, seed: T) {
  let state = seed;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = localStorage.getItem(ns(key));
      if (raw) state = { ...seed, ...JSON.parse(raw) };
    } catch {
      /* keep the seed */
    }
  };

  const update = (fn: (s: T) => T) => {
    load();
    state = fn(state);
    try {
      localStorage.setItem(ns(key), JSON.stringify(state));
    } catch {
      /* storage blocked: still works for this visit */
    }
    changed(key);
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    load();
    listeners.add(l);
    return () => listeners.delete(l);
  };

  const use = (): T | null =>
    useSyncExternalStore(
      subscribe,
      () => {
        load();
        return state;
      },
      () => null,
    );

  const get = () => {
    load();
    return state;
  };

  const reset = () => update(() => seed);

  /** Read storage again, e.g. after setup wrote a fresh planner into it. */
  const reload = () => {
    loaded = false;
    state = seed;
    load();
    listeners.forEach((l) => l());
  };

  return { use, update, get, reset, reload, subscribe, key };
}

/** Every store registers here so "Reset demo" can clear them all. */
/** Tell the sync that a key changed on this device (sync.ts listens). */
export function changed(key: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("dp-change", { detail: key }));
}

export const RESETTERS: (() => void)[] = [];
/** Every store, by key, so a new profile can start blank and the day can roll over. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const STORES: Record<string, ReturnType<typeof createStore<any>>> = {};
export function registerStore<T>(key: string, seed: T) {
  const s = createStore(key, seed);
  RESETTERS.push(s.reset);
  STORES[key] = s;
  return s;
}
