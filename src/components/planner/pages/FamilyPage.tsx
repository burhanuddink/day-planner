"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Cake, Car, CookingPot, Droplets, Phone, Plus, RefreshCw, ShoppingBasket, Sparkles, Sprout, Trash, Trash2, Users, UtensilsCrossed } from "lucide-react";
import { Eyebrow, Meter, Panel, PanelHead } from "../ui";
import { TONE, uid, type Tone } from "../store";
import { burst } from "../motion";
import { daysUntil, familyStore, type FamilyState, type Item, type Person, type Plant, type Rota } from "../data/family";
import { Check2, Empty, Field, PageTitle, Sheet, ToneRow, inDays } from "./kit";
import { LOOKS } from "../fresh";

const ROTA_ICON = { car: Car, pan: CookingPot, dish: UtensilsCrossed, bin: Trash } as const;
const PLANT_ART: Record<Plant["kind"], string> = { monstera: "🪴", cactus: "🌵", fern: "🌿", snake: "🌱" };

/** A drawn face, so nobody needs a photo. */
export function Avatar({ p, size = 44 }: { p: Person; size?: number }) {
  if (p.photo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.photo} alt={p.name} width={size} height={size} className="shrink-0 rounded-full object-cover" />;
  const { skin, hair, hairStyle, shirt } = p.look;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="shrink-0 rounded-full" style={{ background: TONE[p.tone].soft }} aria-label={p.name} role="img">
      <path d="M8 48c2-10 8-14 16-14s14 4 16 14z" fill={shirt} />
      <rect x="20" y="27" width="8" height="8" rx="3" fill={skin} />
      {hairStyle === "curly" && <circle cx="24" cy="18" r="13" fill={hair} />}
      {hairStyle === "grey" && <circle cx="24" cy="18" r="12" fill={hair} />}
      <circle cx="24" cy="20" r="10" fill={skin} />
      {hairStyle === "short" && <path d="M14 19c0-7 4-10 10-10s10 3 10 10c-2-3-6-5-10-5s-8 2-10 5z" fill={hair} />}
      {hairStyle === "bun" && (
        <>
          <circle cx="24" cy="7" r="5" fill={hair} />
          <path d="M14 20c0-7 4-11 10-11s10 4 10 11c-3-4-6-6-10-6s-7 2-10 6z" fill={hair} />
        </>
      )}
      {hairStyle === "curly" && <path d="M15 18c2-6 5-8 9-8s7 2 9 8c-3-2-6-3-9-3s-6 1-9 3z" fill={hair} />}
      {hairStyle === "grey" && <path d="M14 21c0-7 4-11 10-11s10 4 10 11c-2-2-3-6-10-6s-8 4-10 6z" fill={hair} />}
      <circle cx="20.5" cy="21" r="1.2" fill="#1c1a24" />
      <circle cx="27.5" cy="21" r="1.2" fill="#1c1a24" />
      <path d="M21 25c1.6 1.4 4.4 1.4 6 0" stroke="#1c1a24" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const upd = (fn: (s: FamilyState) => FamilyState) => familyStore.update(fn);

function ListCard({ title, icon, tone, items, field, people, sub }: { title: string; icon: typeof Users; tone: Tone; items: Item[]; field: "groceries" | "chores"; people: Person[]; sub: string }) {
  const [text, setText] = useState("");
  const [who, setWho] = useState(people[0]?.id ?? "");
  const open = items.filter((i) => !i.done);
  const doneList = items.filter((i) => i.done);
  const toggle = (it: Item) =>
    upd((s) => ({
      ...s,
      [field]: s[field].map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)),
      week: field === "chores" && !it.done ? { ...s.week, [it.who]: (s.week[it.who] ?? 0) + 1 } : s.week,
    }));
  const row = (it: Item) => {
    const p = people.find((x) => x.id === it.who);
    return (
      <div key={it.id} className="dl-row flex items-center gap-3 py-2">
        <Check2 on={it.done} label={it.text} onClick={() => toggle(it)} />
        <span className="min-w-0 flex-1 truncate text-[14px]" style={{ textDecoration: it.done ? "line-through" : undefined, color: it.done ? "var(--dl-ink-3)" : undefined }}>
          {it.text}
        </span>
        {it.from === "meals" && <span className="dl-chip dl-chip-mint h-5">meal plan</span>}
        {p && <Avatar p={p} size={24} />}
        <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => upd((s) => ({ ...s, [field]: s[field].filter((x) => x.id !== it.id) }))}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };
  return (
    <Panel>
      <PanelHead icon={icon} tone={tone} title={title} sub={sub} right={doneList.length > 0 && <button className="dl-chip dl-chip-grey h-7" onClick={() => upd((s) => ({ ...s, [field]: s[field].filter((x) => !x.done) }))}>Clear {doneList.length} done</button>} />
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          upd((s) => ({ ...s, [field]: [...s[field], { id: uid(), text: text.trim(), who, done: false }] }));
          setText("");
        }}
      >
        <input className="dl-input h-10 min-w-0 flex-1" placeholder={field === "groceries" ? "Milk, atta, bananas" : "Fix the tap"} value={text} onChange={(e) => setText(e.target.value)} />
        {people.length > 1 && (
          <select className="dl-input dl-select h-10 w-[100px]" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Who">
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <button className="dl-btn dl-btn-ghost h-10" disabled={!text.trim()}>
          Add
        </button>
      </form>
      <div className="divide-y divide-[var(--dl-line)]">
        {open.map(row)}
        {doneList.map(row)}
      </div>
      {!items.length && <Empty>Nothing on this list.</Empty>}
    </Panel>
  );
}

export default function FamilyPage() {
  const s = familyStore.use();
  const [spin, setSpin] = useState<{ deg: number; pick: string | null }>({ deg: 0, pick: null });
  const [sheet, setSheet] = useState<null | "person" | "rota" | "birthday" | "friend" | "plant">(null);
  if (!s) return null;
  const people = s.people;
  const birthdays = [...s.birthdays].map((b) => ({ ...b, days: daysUntil(b.date) })).sort((a, b) => a.days - b.days);
  const thirsty = s.plants.filter((p) => p.since >= p.every);
  const overdue = s.friends.filter((f) => f.last >= f.every);
  const maxWeek = Math.max(1, ...Object.values(s.week));
  const seg = 360 / Math.max(1, s.wheel.length);
  const colors = ["#3451e8", "#7c5cff", "#e5486a", "#0e9f6e", "#d48a00", "#1d8fe1", "#e0559b", "#3a4370"];

  const spinWheel = () => {
    if (!s.wheel.length) return;
    const i = Math.floor(Math.random() * s.wheel.length);
    const deg = spin.deg + 360 * 4 + (360 - (spin.deg % 360)) - (i * seg + seg / 2);
    setSpin({ deg, pick: null });
    setTimeout(() => setSpin((x) => ({ ...x, pick: s.wheel[i] })), 2100);
  };

  return (
    <div className="space-y-5 pb-6">
      <PageTitle
        eyebrow="Family and home"
        title="Everyone, in one place"
        sub="Whose turn it is, the shared lists, birthdays, friends to call and the plants. Each person can have their own planner too, set that up under Profiles."
        right={
          <button className="dl-btn dl-btn-primary h-9" onClick={() => setSheet("person")}>
            <Plus className="h-4 w-4" /> Add someone
          </button>
        }
      />

      <Panel>
        <PanelHead icon={Users} tone="pink" title="The household" sub="Chores ticked this week" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {people.map((p) => (
            <div key={p.id} className="group relative flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-3">
              <Avatar p={p} size={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{p.name}</p>
                <p className="truncate text-[12px] text-[var(--dl-ink-3)]">{p.role}</p>
                <Meter pct={(s.week[p.id] ?? 0) / maxWeek} tone={p.tone} className="mt-1.5" />
              </div>
              <span className="dl-display text-[22px] tabular-nums">{s.week[p.id] ?? 0}</span>
              {people.length > 1 && (
                <button aria-label={`Remove ${p.name}`} className="absolute top-1 right-1 hidden h-6 w-6 items-center justify-center rounded-full text-[var(--dl-ink-3)] group-hover:flex hover:bg-white" onClick={() => confirm(`Remove ${p.name} from the household?`) && upd((x) => ({ ...x, people: x.people.filter((y) => y.id !== p.id) }))}>
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <PanelHead icon={RefreshCw} tone="blue" title="Whose turn" sub="Tap Done and it passes to the next person" right={<button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setSheet("rota")}><Plus className="h-3.5 w-3.5" /> Add a job</button>} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {s.rota.map((r) => {
            const Icon = ROTA_ICON[r.icon];
            const nowId = r.order[r.turn % Math.max(1, r.order.length)];
            const p = people.find((x) => x.id === nowId);
            const next = people.find((x) => x.id === r.order[(r.turn + 1) % Math.max(1, r.order.length)]);
            return (
              <div key={r.id} className="flex flex-col rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold">
                  <Icon className="h-4 w-4 text-[var(--dl-primary)]" /> {r.job}
                  <button aria-label="Remove job" className="ml-auto text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => upd((x) => ({ ...x, rota: x.rota.filter((y) => y.id !== r.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <motion.div key={nowId} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="my-3 flex items-center gap-3">
                  {p && <Avatar p={p} size={44} />}
                  <div>
                    <p className="dl-display text-[24px] leading-none">{p?.name ?? "Nobody"}</p>
                    <p className="text-[11.5px] text-[var(--dl-ink-3)]">next: {next?.name ?? "?"}</p>
                  </div>
                </motion.div>
                <button
                  className="dl-btn dl-btn-primary dl-btn-sm mt-auto"
                  onClick={(e) => {
                    burst(e.clientX, e.clientY, { count: 8 });
                    upd((x) => ({ ...x, rota: x.rota.map((y) => (y.id === r.id ? { ...y, turn: (y.turn + 1) % Math.max(1, y.order.length) } : y)), week: nowId ? { ...x.week, [nowId]: (x.week[nowId] ?? 0) + 1 } : x.week }));
                  }}
                >
                  Done, pass it on
                </button>
              </div>
            );
          })}
        </div>
        {!s.rota.length && <Empty>School run, dinner, dishes, bins: add the jobs that go round.</Empty>}
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <ListCard title="Shopping list" icon={ShoppingBasket} tone="green" items={s.groceries} field="groceries" people={people} sub={`${s.groceries.filter((g) => !g.done).length} to buy · the meal plan adds to it`} />
        <ListCard title="Jobs around the house" icon={Sparkles} tone="violet" items={s.chores} field="chores" people={people} sub={`${s.chores.filter((g) => !g.done).length} open`} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
        <Panel>
          <PanelHead icon={Cake} tone="pink" title="Birthdays" sub={birthdays[0] ? `${birthdays[0].name} ${inDays(birthdays[0].days)}` : "None saved yet"} right={<button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setSheet("birthday")}><Plus className="h-3.5 w-3.5" /></button>} />
          <div className="divide-y divide-[var(--dl-line)]">
            {birthdays.map((b) => (
              <div key={b.id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl text-white" style={{ background: TONE[b.tone].bg }}>
                  <span className="text-[14px] leading-none font-bold">{b.date.slice(3)}</span>
                  <span className="text-[9px] uppercase">{new Date(2000, Number(b.date.slice(0, 2)) - 1, 1).toLocaleDateString("en-GB", { month: "short" })}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{b.name}</p>
                  <p className="text-[12px] text-[var(--dl-ink-3)]">{b.age ? `turns ${b.age}, ` : ""}{inDays(b.days)}</p>
                </div>
                <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => upd((x) => ({ ...x, birthdays: x.birthdays.filter((y) => y.id !== b.id) }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          {!birthdays.length && <Empty>They show on the Calendar too.</Empty>}
        </Panel>

        <Panel>
          <PanelHead icon={Phone} tone="sky" title="Keep in touch" sub={overdue.length ? `${overdue.length} ${overdue.length === 1 ? "person" : "people"} to call` : "All caught up"} right={<button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setSheet("friend")}><Plus className="h-3.5 w-3.5" /></button>} />
          <div className="divide-y divide-[var(--dl-line)]">
            {[...s.friends].sort((a, b) => b.last / b.every - a.last / a.every).map((f) => {
              const late = f.last >= f.every;
              return (
                <div key={f.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: TONE[f.tone].bg }}>
                    {f.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{f.name}</p>
                    <p className="text-[12px]" style={{ color: late ? "var(--dl-coral)" : "var(--dl-ink-3)" }}>
                      {f.last === 0 ? "Talked today" : `${f.last} days ago`} · every {f.every} days
                    </p>
                  </div>
                  <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={(e) => (burst(e.clientX, e.clientY, { count: 6 }), upd((x) => ({ ...x, friends: x.friends.map((y) => (y.id === f.id ? { ...y, last: 0 } : y)) })))}>
                    Talked
                  </button>
                  <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => upd((x) => ({ ...x, friends: x.friends.filter((y) => y.id !== f.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
          {!s.friends.length && <Empty>People you don&apos;t want to drift away from.</Empty>}
        </Panel>

        <Panel>
          <PanelHead icon={Sprout} tone="green" title="Plants" sub={thirsty.length ? `${thirsty.map((p) => p.name).join(", ")} ${thirsty.length === 1 ? "is" : "are"} thirsty` : "Everyone's watered"} right={<button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setSheet("plant")}><Plus className="h-3.5 w-3.5" /></button>} />
          <div className="grid grid-cols-2 gap-2">
            {s.plants.map((p) => {
              const dry = p.since >= p.every;
              return (
                <div key={p.id} className="group relative flex flex-col items-center rounded-2xl p-3 text-center" style={{ background: dry ? "var(--dl-thirsty)" : "var(--dl-surface-2)" }}>
                  <motion.span className={dry ? "" : "dl-sway"} animate={dry ? { rotate: [0, -6, 0] } : {}} transition={{ repeat: Infinity, duration: 2 }} style={{ fontSize: 34, filter: dry ? "saturate(0.6)" : undefined }}>
                    {PLANT_ART[p.kind]}
                  </motion.span>
                  <p className="text-[13px] font-semibold">{p.name}</p>
                  <p className="text-[11px]" style={{ color: dry ? "var(--dl-coral)" : "var(--dl-ink-3)" }}>
                    {dry ? (p.since === p.every ? "water today" : `${p.since - p.every}d late`) : `water in ${p.every - p.since}d`}
                  </p>
                  <button className="dl-chip dl-chip-sky mt-1.5 h-6" onClick={(e) => (burst(e.clientX, e.clientY, { count: 6 }), upd((x) => ({ ...x, plants: x.plants.map((y) => (y.id === p.id ? { ...y, since: 0 } : y)) })))}>
                    <Droplets className="h-3 w-3" /> Watered
                  </button>
                  <button aria-label="Remove" className="absolute top-1 right-1 hidden h-6 w-6 items-center justify-center rounded-full text-[var(--dl-ink-3)] group-hover:flex" onClick={() => upd((x) => ({ ...x, plants: x.plants.filter((y) => y.id !== p.id) }))}>
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          {!s.plants.length && <Empty>Add the plants and how often they need water.</Empty>}
        </Panel>
      </div>

      <Panel>
        <PanelHead icon={Sparkles} tone="sun" title="Chore wheel" sub="Can't decide who does what? Spin it." />
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative">
            <span className="absolute top-[-6px] left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[9px] border-t-[16px] border-x-transparent border-t-[var(--dl-ink)]" />
            <motion.svg width="220" height="220" viewBox="-110 -110 220 220" animate={{ rotate: spin.deg }} transition={{ duration: 2, ease: [0.2, 0.8, 0.2, 1] }}>
              {s.wheel.map((w, i) => {
                const a0 = ((i * seg - 90) * Math.PI) / 180;
                const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
                const mid = (((i + 0.5) * seg - 90) * Math.PI) / 180;
                return (
                  <g key={w + i}>
                    <path d={`M0 0 L${100 * Math.cos(a0)} ${100 * Math.sin(a0)} A100 100 0 0 1 ${100 * Math.cos(a1)} ${100 * Math.sin(a1)} Z`} fill={colors[i % colors.length]} />
                    <text x={62 * Math.cos(mid)} y={62 * Math.sin(mid)} fill="#fff" fontSize="10" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(i + 0.5) * seg} ${62 * Math.cos(mid)} ${62 * Math.sin(mid)})`}>
                      {w.length > 12 ? w.slice(0, 11) + "…" : w}
                    </text>
                  </g>
                );
              })}
              <circle r="16" fill="var(--dl-surface)" />
            </motion.svg>
          </div>
          <div className="flex-1 space-y-3">
            <button className="dl-btn dl-btn-primary" onClick={spinWheel} disabled={!s.wheel.length}>
              Spin
            </button>
            {spin.pick && (
              <div className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
                <p className="dl-display text-[26px] leading-none">{spin.pick}</p>
                <p className="mt-2 mb-2 text-[12.5px] text-[var(--dl-ink-3)]">Who&apos;s doing it?</p>
                <div className="flex flex-wrap gap-1.5">
                  {people.map((p) => (
                    <button key={p.id} className="dl-chip h-8 px-3" style={{ background: TONE[p.tone].soft, color: TONE[p.tone].ink }} onClick={() => (upd((x) => ({ ...x, chores: [...x.chores, { id: uid(), text: spin.pick!, who: p.id, done: false }] })), setSpin((x) => ({ ...x, pick: null })))}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <WheelEditor wheel={s.wheel} />
          </div>
        </div>
      </Panel>

      <AddSheet kind={sheet} onClose={() => setSheet(null)} people={people} />
    </div>
  );
}

function WheelEditor({ wheel }: { wheel: string[] }) {
  const [text, setText] = useState("");
  return (
    <div>
      <Eyebrow>On the wheel</Eyebrow>
      <div className="flex flex-wrap gap-1.5">
        {wheel.map((w, i) => (
          <button key={w + i} className="dl-chip dl-chip-grey h-7" onClick={() => upd((x) => ({ ...x, wheel: x.wheel.filter((_, k) => k !== i) }))} title="Remove">
            {w} ×
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          upd((x) => ({ ...x, wheel: [...x.wheel, text.trim()].slice(0, 12) }));
          setText("");
        }}
      >
        <input className="dl-input h-9 min-w-0 flex-1" placeholder="Add a chore to the wheel" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="dl-btn dl-btn-ghost h-9" disabled={!text.trim()}>
          Add
        </button>
      </form>
    </div>
  );
}


function AddSheet({ kind, onClose, people }: { kind: null | "person" | "rota" | "birthday" | "friend" | "plant"; onClose: () => void; people: Person[] }) {
  const titles = { person: "Add someone", rota: "A job that goes round", birthday: "Add a birthday", friend: "Someone to keep in touch with", plant: "Add a plant" } as const;
  return (
    <Sheet open={!!kind} title={kind ? titles[kind] : ""} onClose={onClose}>
      {kind === "person" && <PersonForm onClose={onClose} />}
      {kind === "rota" && <RotaForm onClose={onClose} people={people} />}
      {kind === "birthday" && <SimpleForm onClose={onClose} kind="birthday" />}
      {kind === "friend" && <SimpleForm onClose={onClose} kind="friend" />}
      {kind === "plant" && <SimpleForm onClose={onClose} kind="plant" />}
    </Sheet>
  );
}

function PersonForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [tone, setTone] = useState<Tone>("coral");
  const [look, setLook] = useState(0);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        upd((s) => ({ ...s, people: [...s.people, { id: uid(), name: name.trim(), role: role.trim(), tone, look: LOOKS[look] }] }));
        onClose();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name">
          <input autoFocus className="dl-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        </Field>
        <Field label="Who they are">
          <input className="dl-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Dad" />
        </Field>
      </div>
      <Field label="Face">
        <div className="flex flex-wrap gap-2">
          {LOOKS.map((l, i) => (
            <button key={i} type="button" onClick={() => setLook(i)} className="rounded-full" style={{ outline: look === i ? "2px solid var(--dl-ink)" : "none", outlineOffset: 2 }}>
              <Avatar p={{ id: "x", name: "", role: "", tone, look: l }} size={40} />
            </button>
          ))}
        </div>
      </Field>
      <ToneRow value={tone} onChange={setTone} />
      <button className="dl-btn dl-btn-primary w-full" disabled={!name.trim()}>
        Add to the household
      </button>
    </form>
  );
}

function RotaForm({ onClose, people }: { onClose: () => void; people: Person[] }) {
  const [job, setJob] = useState("");
  const [icon, setIcon] = useState<Rota["icon"]>("pan");
  const [order, setOrder] = useState<string[]>(people.map((p) => p.id));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!job.trim() || !order.length) return;
        upd((s) => ({ ...s, rota: [...s.rota, { id: uid(), job: job.trim(), icon, order, turn: 0 }] }));
        onClose();
      }}
    >
      <Field label="Job">
        <input autoFocus className="dl-input" value={job} onChange={(e) => setJob(e.target.value)} placeholder="Dinner" />
      </Field>
      <div className="flex gap-1.5">
        {(Object.keys(ROTA_ICON) as Rota["icon"][]).map((k) => {
          const I = ROTA_ICON[k];
          return (
            <button key={k} type="button" onClick={() => setIcon(k)} className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: icon === k ? "var(--dl-primary-soft)" : "var(--dl-surface-2)", color: icon === k ? "var(--dl-primary)" : "var(--dl-ink-3)" }}>
              <I className="h-4 w-4" />
            </button>
          );
        })}
      </div>
      <Field label="Who takes turns, in order">
        <div className="flex flex-wrap gap-1.5">
          {people.map((p) => {
            const i = order.indexOf(p.id);
            return (
              <button key={p.id} type="button" className="dl-chip h-8 px-3" style={{ background: i >= 0 ? TONE[p.tone].ink : TONE[p.tone].soft, color: i >= 0 ? "#fff" : TONE[p.tone].ink }} onClick={() => setOrder((o) => (i >= 0 ? o.filter((x) => x !== p.id) : [...o, p.id]))}>
                {i >= 0 ? `${i + 1}. ` : ""}
                {p.name}
              </button>
            );
          })}
        </div>
      </Field>
      <button className="dl-btn dl-btn-primary w-full" disabled={!job.trim() || !order.length}>
        Add job
      </button>
    </form>
  );
}

function SimpleForm({ onClose, kind }: { onClose: () => void; kind: "birthday" | "friend" | "plant" }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [age, setAge] = useState("");
  const [every, setEvery] = useState(kind === "plant" ? 4 : 14);
  const [plant, setPlant] = useState<Plant["kind"]>("monstera");
  const [tone, setTone] = useState<Tone>("pink");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        if (kind === "birthday") {
          if (!date) return;
          upd((s) => ({ ...s, birthdays: [...s.birthdays, { id: uid(), name: name.trim(), date: date.slice(5), age: age ? Number(age) : undefined, tone }] }));
        } else if (kind === "friend") upd((s) => ({ ...s, friends: [...s.friends, { id: uid(), name: name.trim(), last: 0, every, tone }] }));
        else upd((s) => ({ ...s, plants: [...s.plants, { id: uid(), name: name.trim(), kind: plant, every, since: 0 }] }));
        onClose();
      }}
    >
      <Field label="Name">
        <input autoFocus className="dl-input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {kind === "birthday" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Birthday">
            <input type="date" className="dl-input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Turning (optional)">
            <input type="number" className="dl-input" value={age} onChange={(e) => setAge(e.target.value)} />
          </Field>
        </div>
      )}
      {kind !== "birthday" && (
        <Field label={kind === "plant" ? "Water every N days" : "Talk every N days"}>
          <input type="number" min={1} className="dl-input" value={every} onChange={(e) => setEvery(Math.max(1, Number(e.target.value) || 1))} />
        </Field>
      )}
      {kind === "plant" && (
        <div className="flex gap-1.5">
          {(Object.keys(PLANT_ART) as Plant["kind"][]).map((k) => (
            <button key={k} type="button" onClick={() => setPlant(k)} className="flex h-11 w-11 items-center justify-center rounded-xl text-[22px]" style={{ background: plant === k ? "var(--dl-primary-soft)" : "var(--dl-surface-2)" }}>
              {PLANT_ART[k]}
            </button>
          ))}
        </div>
      )}
      {kind !== "plant" && <ToneRow value={tone} onChange={setTone} />}
      <button className="dl-btn dl-btn-primary w-full" disabled={!name.trim() || (kind === "birthday" && !date)}>
        Save
      </button>
    </form>
  );
}
