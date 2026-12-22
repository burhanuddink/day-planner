"use client";

import { useState, useSyncExternalStore } from "react";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { accountHasPlanner, onSync, resetPassword, signIn, signOutSync, syncConfigured, syncStatus } from "./sync";
import { isSetUp } from "./Setup";

/** Sign in once on each device and the planner stays the same on both. */
export default function SyncPanel({ compact = false }: { compact?: boolean }) {
  const st = useSyncExternalStore(onSync, syncStatus, syncStatus);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (!syncConfigured())
    return <p className="text-[13px] text-[var(--dl-ink-3)]">Live sync isn&apos;t switched on in this version yet. Backup files still move everything.</p>;

  if (st.email && st.state !== "signed-out")
    return (
      <div className="space-y-2 text-[13px]">
        <p className="flex items-center gap-2">
          {st.state === "error" ? <CloudOff className="h-4 w-4 text-[var(--dl-coral)]" /> : st.state === "syncing" ? <RefreshCw className="dl-spin h-4 w-4 text-[var(--dl-primary)]" /> : <Cloud className="h-4 w-4 text-[var(--dl-mint)]" />}
          <span>
            <b>{st.email}</b> · {st.state === "synced" ? `synced${st.at ? ` at ${new Date(st.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}` : st.state === "offline" ? "offline, will sync when back online" : st.state === "error" ? "sync problem" : "syncing"}
          </span>
        </p>
        {st.state === "error" && st.note && <p className="text-[12px] text-[var(--dl-coral)]">{st.note}</p>}
        <button className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => confirm("Stop syncing on this device? What's here stays here.") && signOutSync()}>
          Sign out on this device
        </button>
      </div>
    );

  const go = async (create: boolean) => {
    setBusy(true);
    setMsg("");
    try {
      const hasLocal = isSetUp();
      await signIn(email.trim(), pw, create, "account");
      if (!create && hasLocal && (await accountHasPlanner())) {
        const useAccount = confirm("Your account already has a planner. OK uses the synced one and replaces what's on this device. Cancel sends this device's planner up instead.");
        if (!useAccount) await signIn(email.trim(), pw, false, "device");
      }
      setMsg(create ? "Account made. This device now syncs." : "Signed in. Bringing your planner over…");
      setPw("");
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      setMsg(
        code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")
          ? "That email and password don't match. New here? Tap Make an account."
          : code.includes("email-already-in-use")
            ? "That email already has an account. Tap Sign in."
            : code.includes("weak-password")
              ? "Use at least 6 characters for the password."
              : code.includes("network")
                ? "No connection. Try again when you're online."
                : "Couldn't sign in just now. Try again.",
      );
    }
    setBusy(false);
  };

  return (
    <form className="space-y-2" onSubmit={(e) => (e.preventDefault(), go(false))}>
      {!compact && <p className="text-[13px] text-[var(--dl-ink-2)]">Use the same email and password on the laptop and the phone. Each account sees only its own planners.</p>}
      <input className="dl-input" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="dl-input" type="password" autoComplete="current-password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button className="dl-btn dl-btn-primary dl-btn-sm" disabled={busy || !email || pw.length < 6}>
          Sign in
        </button>
        <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" disabled={busy || !email || pw.length < 6} onClick={() => go(true)}>
          Make an account
        </button>
        <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" disabled={!email} onClick={() => resetPassword(email.trim()).then(() => setMsg("A reset link is on its way to your email."), () => setMsg("Couldn't send the reset link."))}>
          Forgot password
        </button>
      </div>
      {msg && <p className="text-[12px] text-[var(--dl-primary)]">{msg}</p>}
    </form>
  );
}
