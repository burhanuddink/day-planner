"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { TONE, type Tone } from "../store";

/**
 * Small pieces shared by the seven pages, built from the same classes the
 * Today page uses (dl-card, dl-btn, dl-chip, dl-input, dl-check), so every
 * page reads as one app.
 */

export const TONES: Tone[] = ["blue", "violet", "coral", "green", "sun", "sky", "pink", "ink"];

/** The big serif title every page opens with. */
export function PageTitle({ eyebrow, title, sub, right }: { eyebrow: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-1 pt-2 pb-1">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--dl-ink-3)] uppercase">{eyebrow}</p>
        <h1 className="dl-display mt-1 text-[40px] leading-[1] text-[var(--dl-ink)] sm:text-[52px]">{title}</h1>
        {sub && <p className="mt-2 max-w-[560px] text-[14px] text-[var(--dl-ink-2)]">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

/** Pill switch, like the sky picker on Today. */
export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="inline-flex gap-1 rounded-full bg-[var(--dl-surface-2)] p-1" role="tablist" aria-label={label}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.id)}
            className="relative h-8 rounded-full px-3.5 text-[12.5px] font-semibold"
            style={{ color: on ? "var(--dl-ink)" : "var(--dl-ink-3)" }}
          >
            {on && <motion.span layoutId={`tab-${label}`} className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Check2({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button className="dl-check" data-on={on} onClick={onClick} aria-label={label} aria-pressed={on}>
      {on && <Check className="h-3 w-3" strokeWidth={3.2} />}
    </button>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed px-4 py-5 text-center text-[13px] text-[var(--dl-ink-3)]" style={{ borderColor: "var(--dl-line-2)" }}>{children}</p>;
}

export function Dot({ tone, size = 8 }: { tone: Tone; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: TONE[tone].ink }} />;
}

export function ToneRow({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TONES.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          aria-label={t}
          aria-pressed={t === value}
          className="h-7 w-7 rounded-full transition-transform hover:scale-110"
          style={{ background: TONE[t].bg, outline: t === value ? "2px solid var(--dl-ink)" : "none", outlineOffset: 2 }}
        />
      ))}
    </div>
  );
}

/** A centred dialog for the add and edit forms. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0e1530]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-label={title}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-scroll max-h-[92vh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="dl-display text-[28px] leading-none">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--dl-surface-2)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="dl-eyebrow mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

/** "08:30" ⇄ minutes */
export const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const toHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const niceDate = (isoDate: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(isoDate + "T00:00:00").toLocaleDateString("en-GB", opts);

export const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n < 0 ? `${-n}d ago` : `in ${n}d`);

/** Small bar chart used by several pages. */
export function Bars({ values, labels, tone, max, highlight, unit = "" }: { values: number[]; labels: string[]; tone: Tone; max?: number; highlight?: number; unit?: string }) {
  const top = max ?? Math.max(1, ...values);
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
      {values.map((v, i) => (
        <div key={i} className="flex flex-col items-center gap-1.5" title={`${labels[i]}: ${v}${unit}`}>
          <div className="relative flex h-[96px] w-full items-end overflow-hidden rounded-xl bg-[var(--dl-surface-2)]">
            <motion.span
              className="w-full rounded-xl"
              style={{ background: i === highlight ? TONE[tone].bg : TONE[tone].ink, opacity: i === highlight ? 1 : 0.75 }}
              initial={{ height: 0 }}
              whileInView={{ height: `${Math.min(1, v / top) * 100}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <span className={`text-[11px] font-semibold ${i === highlight ? "text-[var(--dl-primary)]" : "text-[var(--dl-ink-3)]"}`}>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

/** Round progress ring with a number in the middle. */
export function Ring({ pct, tone, size = 120, stroke = 11, children }: { pct: number; tone: Tone; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--dl-track)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TONE[tone].ink}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, pct))) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
