"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Repeat, Trash2 } from "lucide-react";
import { Panel, PanelHead } from "../ui";
import { TONE, uid, update as updateDay, type Tone } from "../store";
import { calendarStore, KINDS, KIND_TONE, iso, type CalEvent, type Kind } from "../data/calendar";
import { plansStore } from "../data/plans";
import { familyStore } from "../data/family";
import { money, moneyStore, monthKey, type Bill } from "../data/money";
import { Check2, Empty, Field, PageTitle, Sheet, Tabs, niceDate, toHHMM, toMin } from "./kit";

/** One thing on the calendar, whichever page it came from. */
interface Item {
  key: string;
  date: string;
  title: string;
  tone: Tone;
  kind: Kind;
  time?: string;
  ev?: CalEvent; // only your own events can be moved or edited
  bill?: Bill;
  from: string;
}

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const startOfWeek = (d: Date) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

function useItems(from: Date, to: Date, show: Set<Kind>) {
  const cal = calendarStore.use();
  const plans = plansStore.use();
  const fam = familyStore.use();
  const mon = moneyStore.use();
  return useMemo(() => {
    const out: Item[] = [];
    if (!cal || !plans || !fam || !mon) return out;
    const a = iso(from);
    const b = iso(to);
    for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
      const key = iso(d);
      cal.events.forEach((e) => {
        const repeat = e.weekly && e.date <= key && new Date(e.date + "T00:00:00").getDay() === d.getDay();
        if (e.date === key || (repeat && e.date !== key))
          out.push({ key: `${e.id}-${key}`, date: key, title: e.title, tone: KIND_TONE[e.kind], kind: e.kind, time: e.start != null ? toHHMM(e.start) : undefined, ev: e, from: e.task ? "To do" : e.where ?? "" });
      });
      fam.birthdays.forEach((bd) => {
        if (key.slice(5) === bd.date) out.push({ key: `bd-${bd.id}-${key}`, date: key, title: `${bd.name}'s birthday${bd.age ? ` (${bd.age})` : ""}`, tone: "pink", kind: "family", from: "Family" });
      });
      mon.bills.forEach((bill) => {
        if (d.getDate() !== bill.day) return;
        // a paid bill leaves the calendar for that month
        if (bill.paidMonth === monthKey(d)) return;
        out.push({ key: `bill-${bill.id}-${key}`, date: key, title: `${bill.name} ${money(bill.amount)}`, tone: "sun", kind: "money", bill, from: "Money" });
      });
    }
    plans.trips.forEach((t) => {
      if (t.date >= a && t.date <= b) out.push({ key: `trip-${t.id}`, date: t.date, title: t.name, tone: "coral", kind: "trip", from: t.place });
    });
    return out.filter((x) => show.has(x.kind)).sort((x, y) => (x.time ?? "00").localeCompare(y.time ?? "00"));
  }, [cal, plans, fam, mon, from, to, show]);
}

function Chip({ item, onPick, picked }: { item: Item; onPick: (i: Item) => void; picked: boolean }) {
  const t = TONE[item.tone];
  const done = item.ev?.task && item.ev.done;
  return (
    <button
      draggable={!!item.ev}
      onDragStart={(e) => item.ev && e.dataTransfer.setData("text/plain", item.ev.id)}
      onClick={(e) => {
        e.stopPropagation();
        onPick(item);
      }}
      title={`${item.time ? item.time + " " : ""}${item.title}${item.from ? ", " + item.from : ""}`}
      className="flex w-full min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold"
      style={{ background: t.soft, color: t.ink, outline: picked ? `2px solid ${t.ink}` : "none", textDecoration: done ? "line-through" : undefined, cursor: item.ev ? "grab" : "pointer" }}
    >
      {item.ev?.weekly && <Repeat className="h-2.5 w-2.5 shrink-0" />}
      {item.time && <span className="shrink-0 opacity-70">{item.time}</span>}
      <span className="truncate">{item.title}</span>
    </button>
  );
}

function moveEvent(id: string, date: string) {
  calendarStore.update((s) => ({ ...s, events: s.events.map((e) => (e.id === id ? { ...e, date } : e)) }));
}

export default function CalendarPage() {
  const [mode, setMode] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [show, setShow] = useState<Set<Kind>>(() => new Set(KINDS.map((k) => k.id)));
  const [picked, setPicked] = useState<Item | null>(null);
  const [day, setDay] = useState<string>(() => iso(new Date()));
  const [edit, setEdit] = useState<CalEvent | null>(null);
  const todayKey = iso(new Date());

  const { from, to, cells } = useMemo(() => {
    if (mode === "week") {
      const f = startOfWeek(cursor);
      return { from: f, to: addDays(f, 6), cells: Array.from({ length: 7 }, (_, i) => addDays(f, i)) };
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const f = startOfWeek(first);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const weeks = Math.ceil(((last.getTime() - f.getTime()) / 86400000 + 1) / 7);
    return { from: f, to: addDays(f, weeks * 7 - 1), cells: Array.from({ length: weeks * 7 }, (_, i) => addDays(f, i)) };
  }, [mode, cursor]);

  const items = useItems(from, to, show);
  const byDay = useMemo(() => {
    const m = new Map<string, Item[]>();
    items.forEach((i) => m.set(i.date, [...(m.get(i.date) ?? []), i]));
    return m;
  }, [items]);

  const shift = (n: number) => setCursor((c) => (mode === "week" ? addDays(c, n * 7) : new Date(c.getFullYear(), c.getMonth() + n, 1)));
  const title = mode === "week" ? `${niceDate(iso(from), { day: "numeric", month: "short" })} to ${niceDate(iso(to), { day: "numeric", month: "short" })}` : cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const tapDay = (key: string) => {
    if (picked?.ev) {
      moveEvent(picked.ev.id, key);
      setPicked(null);
    }
    setDay(key);
  };
  const pick = (i: Item) => {
    setDay(i.date);
    setPicked((p) => (p?.key === i.key ? null : i));
  };

  const dayItems = byDay.get(day) ?? [];

  return (
    <div className="space-y-5 pb-6">
      <PageTitle
        eyebrow="Calendar"
        title={title}
        sub="Events, to dos, bills, trips and birthdays in one place. Drag your own events to another day, or tap one and then tap the new day."
        right={
          <>
            <Tabs label="calendar-mode" value={mode} onChange={setMode} options={[{ id: "month", label: "Month" }, { id: "week", label: "Week" }]} />
            <div className="flex gap-1">
              <button className="dl-btn dl-btn-ghost h-9 w-9 px-0" onClick={() => shift(-1)} aria-label="Back">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button className="dl-btn dl-btn-ghost h-9 px-3" onClick={() => (setCursor(new Date()), setDay(todayKey))}>
                Today
              </button>
              <button className="dl-btn dl-btn-ghost h-9 w-9 px-0" onClick={() => shift(1)} aria-label="Forward">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button className="dl-btn dl-btn-primary h-9" onClick={() => setEdit({ id: "", title: "", date: day, kind: "me" })}>
              <Plus className="h-4 w-4" /> Add
            </button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 px-1">
        {KINDS.map((k) => {
          const on = show.has(k.id);
          return (
            <button
              key={k.id}
              onClick={() => setShow((s) => {
                const n = new Set(s);
                if (n.has(k.id)) n.delete(k.id);
                else n.add(k.id);
                return n;
              })}
              className="dl-chip h-7 px-3"
              style={{ background: on ? TONE[k.tone].soft : "var(--dl-surface-2)", color: on ? TONE[k.tone].ink : "var(--dl-ink-3)" }}
              aria-pressed={on}
            >
              {k.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel pad={false} className="overflow-hidden">
          <div className="grid grid-cols-7 border-b text-center text-[11px] font-semibold tracking-[0.12em] text-[var(--dl-ink-3)] uppercase" style={{ borderColor: "var(--dl-line)" }}>
            {WD.map((w) => (
              <div key={w} className="py-2.5">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d) => {
              const key = iso(d);
              const list = byDay.get(key) ?? [];
              const out = mode === "month" && d.getMonth() !== cursor.getMonth();
              const isToday = key === todayKey;
              const sel = key === day;
              const max = mode === "week" ? 12 : 3;
              return (
                <div
                  key={key}
                  onClick={() => tapDay(key)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain");
                    if (id) moveEvent(id, key);
                    setDay(key);
                  }}
                  className={`flex min-w-0 cursor-pointer flex-col gap-1 border-r border-b p-1 transition-colors sm:p-1.5 ${mode === "week" ? "min-h-[300px]" : "min-h-[78px] sm:min-h-[104px]"}`}
                  style={{ borderColor: "var(--dl-line)", background: sel ? "var(--dl-primary-soft)" : picked?.ev ? "var(--dl-surface-2)" : undefined, opacity: out ? 0.5 : 1 }}
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center self-start rounded-full text-[12px] font-semibold tabular-nums"
                    style={{ background: isToday ? "var(--dl-primary)" : undefined, color: isToday ? "#fff" : "var(--dl-ink-2)" }}
                  >
                    {d.getDate()}
                  </span>
                  <div className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                    {list.slice(0, max).map((i) => (
                      <Chip key={i.key} item={i} onPick={pick} picked={picked?.key === i.key} />
                    ))}
                    {list.length > max && <span className="px-1 text-[10.5px] font-semibold text-[var(--dl-ink-3)]">+{list.length - max} more</span>}
                  </div>
                  {/* phones: dots only, the day list below shows the rest */}
                  <div className="flex flex-wrap gap-0.5 sm:hidden">
                    {list.slice(0, 4).map((i) => (
                      <span key={i.key} className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[i.tone].ink }} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel>
          <PanelHead icon={CalendarDays} tone="blue" title={niceDate(day, { weekday: "long", day: "numeric", month: "long" })} sub={dayItems.length ? `${dayItems.length} ${dayItems.length === 1 ? "thing" : "things"}` : "Nothing yet"} />
          {picked?.ev && (
            <p className="mb-3 rounded-xl bg-[var(--dl-primary-soft)] px-3 py-2 text-[12.5px] text-[var(--dl-primary-2)]">
              Moving “{picked.ev.title}”. Tap any day on the calendar to drop it there.
            </p>
          )}
          <div className="divide-y divide-[var(--dl-line)]">
            <AnimatePresence initial={false}>
              {dayItems.map((i) => (
                <motion.div key={i.key} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="dl-row flex items-center gap-3 py-2.5">
                  {i.ev?.task ? (
                    <Check2 on={!!i.ev.done} label="Done" onClick={() => calendarStore.update((s) => ({ ...s, events: s.events.map((e) => (e.id === i.ev!.id ? { ...e, done: !e.done } : e)) }))} />
                  ) : (
                    <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: TONE[i.tone].ink }} />
                  )}
                  <button className="min-w-0 flex-1 text-left" onClick={() => (i.ev ? setEdit(i.ev) : i.bill ? (location.hash = "money") : null)}>
                    <p className="truncate text-[14px] font-semibold" style={{ textDecoration: i.ev?.done ? "line-through" : undefined }}>
                      {i.title}
                    </p>
                    <p className="truncate text-[12px] text-[var(--dl-ink-3)]">
                      {[i.time ?? "All day", i.from].filter(Boolean).join(" · ")}
                    </p>
                  </button>
                  {i.bill && (
                    <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => moneyStore.update((s) => ({ ...s, bills: s.bills.map((b) => (b.id === i.bill!.id ? { ...b, paidMonth: monthKey(new Date(i.date + "T00:00:00")) } : b)) }))}>
                      Paid
                    </button>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {!dayItems.length && <Empty>A free day. Tap Add to put something on it.</Empty>}
          <button className="dl-btn dl-btn-ghost mt-4 w-full" onClick={() => setEdit({ id: "", title: "", date: day, kind: "me" })}>
            <Plus className="h-4 w-4" /> Add to this day
          </button>
          <p className="mt-auto pt-4 text-[11.5px] text-[var(--dl-ink-3)]">Bills come from Money, trips from Plans and birthdays from Family. Mark a bill paid and it leaves the calendar.</p>
        </Panel>
      </div>

      <EventSheet ev={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function EventSheet({ ev, onClose }: { ev: CalEvent | null; onClose: () => void }) {
  return (
    <Sheet open={!!ev} title={ev?.id ? "Edit event" : "New event"} onClose={onClose}>
      {ev && <EventForm key={ev.id || ev.date} ev={ev} onClose={onClose} />}
    </Sheet>
  );
}

function EventForm({ ev, onClose }: { ev: CalEvent; onClose: () => void }) {
  const [f, setF] = useState<CalEvent>(ev);
  const [allDay, setAllDay] = useState(ev.start == null);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    const clean: CalEvent = { ...f, title: f.title.trim(), start: allDay ? undefined : f.start ?? 9 * 60, end: allDay ? undefined : Math.max((f.start ?? 540) + 15, f.end ?? (f.start ?? 540) + 60) };
    calendarStore.update((s) => (ev.id ? { ...s, events: s.events.map((x) => (x.id === ev.id ? clean : x)) } : { ...s, events: [...s.events, { ...clean, id: uid() }] }));
    if (!ev.id && !clean.task && clean.start != null && clean.date === iso(new Date()))
      updateDay((d) => ({ ...d, blocks: [...d.blocks, { id: uid(), title: clean.title, start: clean.start!, end: clean.end!, tone: KIND_TONE[clean.kind], where: clean.where }] }));
    onClose();
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="What">
        <input autoFocus className="dl-input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Dentist, school play, call the bank" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Day">
          <input type="date" className="dl-input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Where">
          <input className="dl-input" value={f.where ?? ""} onChange={(e) => setF({ ...f, where: e.target.value || undefined })} placeholder="Optional" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-4 text-[13px]">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> All day
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={!!f.weekly} onChange={(e) => setF({ ...f, weekly: e.target.checked })} /> Every week
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={!!f.task} onChange={(e) => setF({ ...f, task: e.target.checked })} /> It&apos;s a to do
        </label>
      </div>
      {!allDay && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <input type="time" className="dl-input" value={toHHMM(f.start ?? 540)} onChange={(e) => setF({ ...f, start: toMin(e.target.value) })} />
          </Field>
          <Field label="Ends">
            <input type="time" className="dl-input" value={toHHMM(f.end ?? (f.start ?? 540) + 60)} onChange={(e) => setF({ ...f, end: toMin(e.target.value) })} />
          </Field>
        </div>
      )}
      <Field label="Kind">
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <button type="button" key={k.id} onClick={() => setF({ ...f, kind: k.id })} className="dl-chip h-8 px-3" style={{ background: f.kind === k.id ? TONE[k.tone].ink : TONE[k.tone].soft, color: f.kind === k.id ? "#fff" : TONE[k.tone].ink }}>
              {k.label}
            </button>
          ))}
        </div>
      </Field>
      <div className="flex gap-2 pt-2">
        {ev.id && (
          <button
            type="button"
            className="dl-btn dl-btn-ghost"
            onClick={() => {
              calendarStore.update((s) => ({ ...s, events: s.events.filter((x) => x.id !== ev.id) }));
              onClose();
            }}
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        )}
        <button className="dl-btn dl-btn-primary flex-1" disabled={!f.title.trim()}>
          Save
        </button>
      </div>
      <p className="text-[11.5px] text-[var(--dl-ink-3)]">Timed events land on your Today timeline when their day starts. A new one for today goes there straight away.</p>
    </form>
  );
}
