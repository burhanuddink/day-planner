"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Droplet, Footprints, HeartHandshake, Leaf, Sparkles, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { healthStore } from "./data/health";
import { money, moneyStore, spentToday } from "./data/money";
import { familyStore } from "./data/family";
import { getDay } from "./store";

/**
 * Small pop ups from your own day: a water nudge, money left, a thirsty
 * plant, someone to call, a habit still open. Each one only shows when
 * there is something true to say.
 */
type Ev = { Icon: typeof Droplet; tone: string; title: string; body: string };
function events(): Ev[] {
  const out: Ev[] = [];
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const h = healthStore.get();
  if (h.water.glasses < h.water.goal && (!h.water.last || mins - h.water.last > 90))
    out.push({ Icon: Droplet, tone: "#1d8fe1", title: "Time for a glass", body: h.water.last ? `Last one was ${Math.floor((mins - h.water.last) / 60)}h ${(mins - h.water.last) % 60}m ago` : `${h.water.goal - h.water.glasses} glasses to go today` });
  if (h.steps.today && h.steps.today < h.steps.goal && mins > 15 * 60) out.push({ Icon: Footprints, tone: "#0e9f6e", title: "A short walk?", body: `${(h.steps.goal - h.steps.today).toLocaleString()} steps to your goal` });
  const m = moneyStore.get();
  if (m.spends.length) out.push({ Icon: Wallet, tone: "#f5a700", title: `${m.spends[m.spends.length - 1].label} logged`, body: `${money(m.dailyBudget - spentToday(m))} left today` });
  const f = familyStore.get();
  const plant = f.plants.find((p) => p.since >= p.every);
  if (plant) out.push({ Icon: Leaf, tone: "#0e9f6e", title: `${plant.name} is thirsty`, body: "Water it today" });
  const friend = f.friends.find((x) => x.last >= x.every);
  if (friend) out.push({ Icon: HeartHandshake, tone: "#e5486a", title: `Call ${friend.name}?`, body: `It's been ${friend.last} days` });
  const day = getDay();
  const d = (now.getDay() + 6) % 7;
  const open = day.habits.filter((x) => !x.week[d]);
  if (open.length && mins > 17 * 60) out.push({ Icon: Sparkles, tone: "#7c5cff", title: `${open.length} ${open.length === 1 ? "habit" : "habits"} left`, body: open.map((x) => x.name).join(", ") });
  return out;
}

export default function LiveFeed() {
  const [shown, setShown] = useState<{ n: number; e: Ev } | null>(null);
  useEffect(() => {
    let n = 0;
    let hide: ReturnType<typeof setTimeout>;
    const show = () => {
      const list = events();
      if (!list.length) return;
      setShown({ n, e: list[n % list.length] });
      n++;
      hide = setTimeout(() => setShown(null), 5200);
    };
    const first = setTimeout(show, 6000);
    const loop = setInterval(show, 45000);
    return () => {
      clearTimeout(first);
      clearTimeout(hide);
      clearInterval(loop);
    };
  }, []);
  const e = shown?.e ?? null;
  const i = shown?.n ?? -1;
  return (
    <div className="pointer-events-none fixed bottom-[148px] left-4 z-30 md:bottom-6 md:left-28" aria-live="polite">
      <AnimatePresence>
        {e && (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="pointer-events-auto flex w-[290px] items-center gap-3 rounded-2xl bg-white/95 p-3 backdrop-blur-xl"
            style={{ boxShadow: "0 20px 50px -20px rgba(14,21,48,0.45)" }}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: e.tone }}>
              <e.Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                {e.title} <span className="dl-live ml-auto" />
              </p>
              <p className="truncate text-[12px] text-[var(--dl-ink-2)]">{e.body}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
