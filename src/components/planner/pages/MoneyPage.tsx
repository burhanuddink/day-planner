"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { PiggyBank, Plus, Receipt, Repeat, Trash2, TrendingUp } from "lucide-react";
import { Eyebrow, Metric, Panel, PanelHead } from "../ui";
import { TONE, fmt, uid, type Tone } from "../store";
import { burst } from "../motion";
import { CATS, CURRENCY, daysUntil, isPaid, money, moneyStore, monthKey, nextDue, spentToday, type Cat } from "../data/money";
import { moneyLogStore } from "../data/extra";
import { Bars, Check2, Empty, Field, PageTitle, Sheet, ToneRow, niceDate } from "./kit";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function useMonth() {
  const s = moneyStore.use();
  const log = moneyLogStore.use();
  return useMemo(() => {
    if (!s || !log) return null;
    const now = new Date();
    const mk = monthKey(now);
    const byCat = Object.fromEntries((Object.keys(CATS) as Cat[]).map((c) => [c, 0])) as Record<Cat, number>;
    Object.entries(log.days).forEach(([d, v]) => {
      if (d.startsWith(mk)) (Object.keys(v) as Cat[]).forEach((c) => (byCat[c] += v[c] ?? 0));
    });
    s.spends.forEach((x) => (byCat[x.cat] += x.amount));
    const total = Object.values(byCat).reduce((a, b) => a + b, 0);
    // six months: the log where it has data, the saved history before it
    const six = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const k = monthKey(d);
      let v = 0;
      Object.entries(log.days).forEach(([day, c]) => day.startsWith(k) && (v += Object.values(c).reduce((a, b) => a + (b ?? 0), 0)));
      if (k === mk) v = total;
      else if (!v) v = s.months.find((m) => m.m === MONTHS[d.getMonth()])?.spent ?? 0;
      return { label: MONTHS[d.getMonth()], v: Math.round(v) };
    });
    const dayOfMonth = now.getDate();
    const daysIn = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const projected = Math.round((total / Math.max(1, dayOfMonth)) * daysIn);
    return { byCat, total, six, projected };
  }, [s, log]);
}

export default function MoneyPage() {
  const s = moneyStore.use();
  const month = useMonth();
  const [f, setF] = useState({ label: "", amount: "", cat: "food" as Cat });
  const [billOpen, setBillOpen] = useState(false);
  const [jarOpen, setJarOpen] = useState(false);
  const [topUp, setTopUp] = useState<Record<string, string>>({});
  if (!s || !month) return null;
  const spent = spentToday(s);
  const left = s.dailyBudget - spent;
  const now = new Date();
  const bills = [...s.bills].sort((a, b) => daysUntil(a.day) - daysUntil(b.day));
  const unpaid = bills.filter((b) => !isPaid(b));
  const dueSoon = unpaid.filter((b) => daysUntil(b.day) <= 7);
  const subs = s.bills.filter((b) => b.kind === "sub").reduce((n, b) => n + b.amount, 0);
  const saved = s.jars.reduce((n, j) => n + j.saved, 0);
  const goal = s.jars.reduce((n, j) => n + j.goal, 0);
  const maxCat = Math.max(1, ...Object.values(month.byCat));
  const over = month.projected > s.monthBudget;

  const addSpend = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(f.amount);
    if (!amount) return;
    const d = new Date();
    moneyStore.update((m) => ({ ...m, spends: [...m.spends, { id: uid(), label: f.label.trim() || CATS[f.cat].label, amount, cat: f.cat, at: fmt(d.getHours() * 60 + d.getMinutes()) }] }));
    setF({ ...f, label: "", amount: "" });
  };

  return (
    <div className="space-y-5 pb-6">
      <PageTitle eyebrow="Money" title={left >= 0 ? `${money(left)} left today` : `${money(-left)} over today`} sub={`This month ${money(month.total)} of ${money(s.monthBudget)}. At this pace the month ends near ${money(month.projected)}${over ? ", over budget" : ", inside budget"}.`} />

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <div className="dl-card p-1.5"><Metric label="Spent today" value={money(spent)} sub={`daily budget ${money(s.dailyBudget)}`} tone={left < 0 ? "coral" : "sun"} pct={spent / Math.max(1, s.dailyBudget)} /></div>
        <div className="dl-card p-1.5"><Metric label="This month" value={money(month.total)} sub={`of ${money(s.monthBudget)}`} tone={over ? "coral" : "blue"} pct={month.total / Math.max(1, s.monthBudget)} /></div>
        <div className="dl-card p-1.5"><Metric label="Bills this week" value={dueSoon.length} sub={dueSoon.length ? money(dueSoon.reduce((n, b) => n + b.amount, 0)) : "nothing due"} tone="violet" /></div>
        <div className="dl-card p-1.5"><Metric label="Saved in jars" value={money(saved)} sub={goal ? `${Math.round((saved / goal) * 100)}% of ${money(goal)}` : "no jars yet"} tone="green" pct={goal ? saved / goal : 0} /></div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead
            icon={Receipt}
            tone="sun"
            title="Today's spending"
            sub={`${s.spends.length} ${s.spends.length === 1 ? "receipt" : "receipts"}. Tomorrow they move into the month.`}
            right={
              <label className="flex items-center gap-1 text-[12px] text-[var(--dl-ink-3)]">
                Budget
                <input className="dl-input h-8 w-20 px-2 text-[12.5px]" type="number" value={s.dailyBudget} onChange={(e) => moneyStore.update((m) => ({ ...m, dailyBudget: Number(e.target.value) || 0 }))} aria-label="Daily budget" />
              </label>
            }
          />
          <form onSubmit={addSpend} className="mb-3 space-y-2">
            <div className="flex gap-2">
              <input className="dl-input h-10 min-w-0 flex-1" placeholder="What was it" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
              <input className="dl-input h-10 w-24" type="number" step="0.01" inputMode="decimal" placeholder={CURRENCY.trim()} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} aria-label="Amount" />
              <button className="dl-btn dl-btn-primary h-10" disabled={!Number(f.amount)}>
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {(Object.keys(CATS) as Cat[]).map((c) => (
                <button key={c} type="button" onClick={() => setF({ ...f, cat: c })} className="dl-chip h-7 px-2.5" style={{ background: f.cat === c ? CATS[c].color : TONE[CATS[c].tone].soft, color: f.cat === c ? "#fff" : TONE[CATS[c].tone].ink }}>
                  {CATS[c].label}
                </button>
              ))}
            </div>
          </form>
          <div className="divide-y divide-[var(--dl-line)]">
            {[...s.spends].reverse().map((x) => (
              <div key={x.id} className="flex items-center gap-3 py-2.5">
                <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: CATS[x.cat].color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{x.label}</p>
                  <p className="text-[12px] text-[var(--dl-ink-3)]">
                    {CATS[x.cat].label} · {x.at}
                  </p>
                </div>
                <span className="text-[14px] font-semibold tabular-nums">{money(x.amount, x.amount % 1 ? 2 : 0)}</span>
                <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => moneyStore.update((m) => ({ ...m, spends: m.spends.filter((y) => y.id !== x.id) }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          {!s.spends.length && <Empty>Nothing spent yet today.</Empty>}
        </Panel>

        <Panel>
          <PanelHead
            icon={TrendingUp}
            tone="blue"
            title="Where it went"
            sub={now.toLocaleDateString("en-GB", { month: "long" })}
            right={
              <label className="flex items-center gap-1 text-[12px] text-[var(--dl-ink-3)]">
                Month
                <input className="dl-input h-8 w-24 px-2 text-[12.5px]" type="number" value={s.monthBudget} onChange={(e) => moneyStore.update((m) => ({ ...m, monthBudget: Number(e.target.value) || 0 }))} aria-label="Monthly budget" />
              </label>
            }
          />
          <div className="space-y-2.5">
            {(Object.keys(CATS) as Cat[])
              .sort((a, b) => month.byCat[b] - month.byCat[a])
              .map((c) => (
                <div key={c} className="flex items-center gap-3">
                  <span className="w-20 text-[13px] font-semibold">{CATS[c].label}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--dl-track)]">
                    <motion.div className="h-full rounded-full" style={{ background: CATS[c].color }} initial={{ width: 0 }} animate={{ width: `${(month.byCat[c] / maxCat) * 100}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
                  </div>
                  <span className="w-20 text-right text-[12.5px] tabular-nums text-[var(--dl-ink-2)]">{money(month.byCat[c])}</span>
                </div>
              ))}
          </div>
          <Eyebrow className="mt-6">Last six months</Eyebrow>
          <Bars values={month.six.map((x) => x.v)} labels={month.six.map((x) => x.label)} tone="blue" highlight={5} />
        </Panel>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead icon={Repeat} tone="violet" title="Bills and subscriptions" sub={`${unpaid.length} still to pay this month · subscriptions ${money(subs)} a month`} right={<button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setBillOpen(true)}><Plus className="h-3.5 w-3.5" /> Add</button>} />
          <div className="divide-y divide-[var(--dl-line)]">
            {bills.map((b) => {
              const paid = isPaid(b);
              const d = daysUntil(b.day);
              return (
                <div key={b.id} className="dl-row flex items-center gap-3 py-2.5">
                  <Check2
                    on={paid}
                    label={`${b.name} paid`}
                    onClick={() => moneyStore.update((m) => ({ ...m, bills: m.bills.map((x) => (x.id === b.id ? { ...x, paidMonth: paid ? null : monthKey(nextDue(x.day)) } : x)) }))}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold" style={{ textDecoration: paid ? "line-through" : undefined, color: paid ? "var(--dl-ink-3)" : undefined }}>
                      {b.name} {b.kind === "sub" && <span className="dl-chip dl-chip-grey ml-1 h-5">sub</span>}
                    </p>
                    <p className="text-[12px]" style={{ color: !paid && d <= 3 ? "var(--dl-coral)" : "var(--dl-ink-3)" }}>
                      {paid ? "Paid" : d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due ${niceDate(`${nextDue(b.day).getFullYear()}-${String(nextDue(b.day).getMonth() + 1).padStart(2, "0")}-${String(b.day).padStart(2, "0")}`, { day: "numeric", month: "short" })}, in ${d} days`}
                    </p>
                  </div>
                  <span className="text-[14px] font-semibold tabular-nums">{money(b.amount)}</span>
                  <button aria-label="Remove" className="text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => confirm(`Remove ${b.name}?`) && moneyStore.update((m) => ({ ...m, bills: m.bills.filter((x) => x.id !== b.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
          {!bills.length && <Empty>Add rent, phone, electricity and the subscriptions you pay for.</Empty>}
          <p className="mt-auto pt-4 text-[11.5px] text-[var(--dl-ink-3)]">Unpaid bills show on the Calendar on their day. Tick one as paid and it leaves the calendar.</p>
        </Panel>

        <Panel>
          <PanelHead icon={PiggyBank} tone="green" title="Savings jars" sub={goal ? `${money(saved)} of ${money(goal)}` : "Name what you're saving for"} right={<button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setJarOpen(true)}><Plus className="h-3.5 w-3.5" /> New jar</button>} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-3">
            {s.jars.map((j) => {
              const p = Math.min(1, j.saved / Math.max(1, j.goal));
              const months = j.monthly ? Math.ceil(Math.max(0, j.goal - j.saved) / j.monthly) : null;
              return (
                <div key={j.id} className="flex flex-col items-center rounded-2xl bg-[var(--dl-surface-2)] p-3 text-center">
                  <div className="relative h-[92px] w-[70px] overflow-hidden rounded-b-[22px] rounded-t-[12px] border-2" style={{ borderColor: TONE[j.tone].ink, background: "var(--dl-surface)" }}>
                    <motion.div className="absolute inset-x-0 bottom-0" style={{ background: TONE[j.tone].bg }} initial={{ height: 0 }} animate={{ height: `${p * 100}%` }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
                    <span className="absolute inset-0 flex items-center justify-center text-[26px]">{j.emoji}</span>
                  </div>
                  <p className="mt-2 truncate text-[13.5px] font-semibold">{j.name}</p>
                  <p className="text-[12px] tabular-nums text-[var(--dl-ink-3)]">
                    {money(j.saved)} / {money(j.goal)}
                  </p>
                  {months != null && p < 1 && <p className="text-[11px] text-[var(--dl-ink-3)]">about {months} months at {money(j.monthly)}</p>}
                  <form
                    className="mt-2 flex w-full gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(topUp[j.id]);
                      if (!n) return;
                      const r = (e.currentTarget as HTMLFormElement).getBoundingClientRect();
                      burst(r.left + r.width / 2, r.top, { count: 10, word: j.saved + n >= j.goal ? "Full!" : undefined });
                      moneyStore.update((m) => ({ ...m, jars: m.jars.map((x) => (x.id === j.id ? { ...x, saved: Math.max(0, x.saved + n) } : x)) }));
                      setTopUp({ ...topUp, [j.id]: "" });
                    }}
                  >
                    <input className="dl-input h-8 min-w-0 flex-1 px-2 text-[12.5px]" type="number" placeholder="+ add" value={topUp[j.id] ?? ""} onChange={(e) => setTopUp({ ...topUp, [j.id]: e.target.value })} aria-label={`Add to ${j.name}`} />
                    <button className="dl-btn dl-btn-ghost dl-btn-sm h-8 px-2">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </form>
                  <button className="mt-1 text-[11px] text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => confirm(`Remove the ${j.name} jar?`) && moneyStore.update((m) => ({ ...m, jars: m.jars.filter((x) => x.id !== j.id) }))}>
                    remove
                  </button>
                </div>
              );
            })}
          </div>
          {!s.jars.length && <Empty>A jar for a trip, a laptop or a rainy day.</Empty>}
          <p className="mt-auto pt-4 text-[11.5px] text-[var(--dl-ink-3)]">A goal on the Plans page can follow a jar, so its flag climbs as the jar fills.</p>
        </Panel>
      </div>

      <BillSheet open={billOpen} onClose={() => setBillOpen(false)} />
      <JarSheet open={jarOpen} onClose={() => setJarOpen(false)} />
    </div>
  );
}

function BillSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: "", amount: "", day: 1, kind: "bill" as "bill" | "sub", tone: "sky" as Tone });
  return (
    <Sheet open={open} title="New bill" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.name.trim() || !Number(f.amount)) return;
          moneyStore.update((m) => ({ ...m, bills: [...m.bills, { id: uid(), name: f.name.trim(), amount: Number(f.amount), day: f.day, kind: f.kind, tone: f.tone, paidMonth: null }] }));
          setF({ ...f, name: "", amount: "" });
          onClose();
        }}
      >
        <Field label="Name">
          <input autoFocus className="dl-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Electricity, Netflix" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount">
            <input className="dl-input" type="number" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </Field>
          <Field label="Due on day">
            <input className="dl-input" type="number" min={1} max={28} value={f.day} onChange={(e) => setF({ ...f, day: Math.max(1, Math.min(28, Number(e.target.value) || 1)) })} />
          </Field>
        </div>
        <div className="flex gap-1.5">
          {(["bill", "sub"] as const).map((k) => (
            <button key={k} type="button" className="dl-chip h-8 px-3" style={{ background: f.kind === k ? "var(--dl-ink)" : "var(--dl-surface-2)", color: f.kind === k ? "#fff" : "var(--dl-ink-2)" }} onClick={() => setF({ ...f, kind: k })}>
              {k === "bill" ? "Bill" : "Subscription"}
            </button>
          ))}
        </div>
        <ToneRow value={f.tone} onChange={(tone) => setF({ ...f, tone })} />
        <button className="dl-btn dl-btn-primary w-full" disabled={!f.name.trim() || !Number(f.amount)}>
          Add bill
        </button>
      </form>
    </Sheet>
  );
}

function JarSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: "", goal: "", saved: "", monthly: "", emoji: "🎯", tone: "green" as Tone });
  return (
    <Sheet open={open} title="New savings jar" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.name.trim() || !Number(f.goal)) return;
          moneyStore.update((m) => ({ ...m, jars: [...m.jars, { id: uid(), name: f.name.trim(), goal: Number(f.goal), saved: Number(f.saved) || 0, monthly: Number(f.monthly) || 0, emoji: f.emoji, tone: f.tone }] }));
          setF({ name: "", goal: "", saved: "", monthly: "", emoji: "🎯", tone: "green" });
          onClose();
        }}
      >
        <Field label="Saving for">
          <input autoFocus className="dl-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Goa trip" />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Goal">
            <input className="dl-input" type="number" value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} />
          </Field>
          <Field label="Saved so far">
            <input className="dl-input" type="number" value={f.saved} onChange={(e) => setF({ ...f, saved: e.target.value })} />
          </Field>
          <Field label="Each month">
            <input className="dl-input" type="number" value={f.monthly} onChange={(e) => setF({ ...f, monthly: e.target.value })} />
          </Field>
        </div>
        <Field label="Icon">
          <div className="flex flex-wrap gap-1.5">
            {["🎯", "🌴", "💻", "☂️", "🚗", "🏠", "🎓", "💍", "🎁", "✈️"].map((em) => (
              <button key={em} type="button" onClick={() => setF({ ...f, emoji: em })} className="flex h-9 w-9 items-center justify-center rounded-xl text-[18px]" style={{ background: f.emoji === em ? "var(--dl-primary-soft)" : "var(--dl-surface-2)" }}>
                {em}
              </button>
            ))}
          </div>
        </Field>
        <ToneRow value={f.tone} onChange={(tone) => setF({ ...f, tone })} />
        <button className="dl-btn dl-btn-primary w-full" disabled={!f.name.trim() || !Number(f.goal)}>
          Make the jar
        </button>
      </form>
    </Sheet>
  );
}

