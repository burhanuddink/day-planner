"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FolderOpen, Trash2, UserPlus } from "lucide-react";
import { Sheet, Field, ToneRow } from "./pages/kit";
import { TONE } from "./store";
import { saveBackup } from "./native";
import { CURRENCIES, activeId, addProfile, profiles, readBackup, readCurrency, removeProfile, renameProfile, restoreBackup, setCurrency, switchTo, type Backup, type Profile } from "./profile";
import Setup from "./Setup";
import SyncPanel from "./SyncPanel";

/** Open from anywhere: settings.open() */
const openers = new Set<() => void>();
export const settings = { open: () => openers.forEach((f) => f()) };

export default function Settings() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = () => setOpen(true);
    openers.add(f);
    return () => void openers.delete(f);
  }, []);
  return (
    <Sheet open={open} title="People and backups" onClose={() => setOpen(false)}>
      {open && <Body />}
    </Sheet>
  );
}

function Body() {
  const [list, setList] = useState<Profile[]>(() => profiles());
  const me = activeId();
  const [name, setName] = useState("");
  const [tone, setTone] = useState<Profile["tone"]>("coral");
  const [file, setFile] = useState<Backup | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  if (editing) return <Setup first={false} onClose={() => setEditing(false)} />;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addProfile(name.trim(), tone, null);
    setList(profiles());
    setName("");
    setMsg(`${name.trim()} is added. Switch to them above and their setup opens, or set it up on their own device from a backup file.`);
  };

  const onFile = async (f: File | undefined) => {
    setErr("");
    if (!f) return;
    try {
      setFile(readBackup(await f.text()));
    } catch {
      setErr("That file isn't a planner backup.");
    }
  };

  return (
    <div className="space-y-6 text-[14px]">
      <section>
        <p className="dl-eyebrow mb-2">Who&apos;s using this planner</p>
        <div className="divide-y divide-[var(--dl-line)] rounded-2xl border" style={{ borderColor: "var(--dl-line)" }}>
          {list.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: TONE[p.tone].bg }}>
                {p.name.slice(0, 1).toUpperCase()}
              </span>
              <input
                className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                defaultValue={p.name}
                aria-label="Name"
                onBlur={(e) => {
                  if (e.target.value.trim() && e.target.value !== p.name) {
                    renameProfile(p.id, e.target.value.trim());
                    setList(profiles());
                  }
                }}
              />
              {p.id === me ? (
                <span className="dl-chip dl-chip-mint">Open now</span>
              ) : (
                <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => switchTo(p.id)}>
                  Switch
                </button>
              )}
              <button className="dl-btn dl-btn-ghost dl-btn-sm" title="Save this person's backup file" onClick={() => saveBackup(p.id)}>
                <Download className="h-3.5 w-3.5" />
              </button>
              {p.id !== "me" && (
                <button
                  aria-label={`Delete ${p.name}`}
                  className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]"
                  onClick={() => {
                    if (!confirm(`Delete ${p.name}'s planner from this device? Save a backup first if you want to keep it.`)) return;
                    removeProfile(p.id);
                    if (p.id === me) location.reload();
                    setList(profiles());
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        <form onSubmit={add} className="mt-3 space-y-3 rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
          <p className="flex items-center gap-2 font-semibold">
            <UserPlus className="h-4 w-4" /> Set up a planner for someone
          </p>
          <input className="dl-input" placeholder="Their name" value={name} onChange={(e) => setName(e.target.value)} />
          <ToneRow value={tone} onChange={setTone} />
          <button className="dl-btn dl-btn-primary w-full" disabled={!name.trim()}>
            Add
          </button>
          {msg && <p className="text-[12.5px] text-[var(--dl-mint)]">{msg}</p>}
        </form>
      </section>

      <section>
        <p className="dl-eyebrow mb-2">Live sync between laptop and phone</p>
        <SyncPanel />
      </section>

      <section>
        <p className="dl-eyebrow mb-2">Backup file</p>
        <p className="mb-3 text-[13px] text-[var(--dl-ink-2)]">A copy you keep, or a way to move a planner without signing in: save it here, send it to the other device, then open it there with “Open a backup file”.</p>
        <div className="flex flex-wrap gap-2">
          <button className="dl-btn dl-btn-primary" onClick={() => saveBackup()}>
            <Download className="h-4 w-4" /> Save a backup file
          </button>
          <button className="dl-btn dl-btn-ghost" onClick={() => input.current?.click()}>
            <FolderOpen className="h-4 w-4" /> Open a backup file
          </button>
          <input ref={input} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        {err && <p className="mt-2 text-[12.5px] text-[var(--dl-coral)]">{err}</p>}
        {file && (
          <div className="mt-3 space-y-2 rounded-2xl border p-3.5" style={{ borderColor: "var(--dl-line)" }}>
            <p className="text-[13px]">
              <b>{file.profile.name}</b>, saved {new Date(file.saved).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}. Where should it go?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className="dl-btn dl-btn-primary dl-btn-sm"
                onClick={() => {
                  if (!confirm("Replace everything in the planner that's open now with this file?")) return;
                  restoreBackup(file, me);
                  location.reload();
                }}
              >
                Replace the one open now
              </button>
              <button
                className="dl-btn dl-btn-ghost dl-btn-sm"
                onClick={() => {
                  const id = restoreBackup(file, "new");
                  switchTo(id);
                }}
              >
                Add as a new person
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Field label="Currency">
          <select className="dl-input dl-select" defaultValue={readCurrency()} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c.trim()}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Goals, habits, targets">
          <button className="dl-btn dl-btn-ghost w-full" onClick={() => setEditing(true)}>
            Edit setup
          </button>
        </Field>
      </section>
      <p className="text-[11.5px] text-[var(--dl-ink-3)]">Everything stays in this browser on this device. Clearing the browser&apos;s site data deletes it, so save a backup now and then.</p>
    </div>
  );
}
