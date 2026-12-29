"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

const LOOKS_RIGHT = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// An email box that answers while you type: a turning arc until the address is
// complete, then a green tick. `taken`: emails that already have a login here.
export function EmailField({ taken = [], ...input }: { taken?: string[] } & React.InputHTMLAttributes<HTMLInputElement>) {
  const t = useT();
  const ref = useRef<HTMLInputElement>(null);
  const [v, setV] = useState("");
  const [settled, setSettled] = useState(false);
  // Password managers may fill the box before this code runs, and a form
  // reset empties it without an input event.
  useEffect(() => {
    const el = ref.current!;
    setV(el.value);
    const onReset = () => setV("");
    el.form?.addEventListener("reset", onReset);
    return () => el.form?.removeEventListener("reset", onReset);
  }, []);
  useEffect(() => {
    setSettled(false);
    const id = setTimeout(() => setSettled(true), 260);
    return () => clearTimeout(id);
  }, [v]);
  const email = v.trim().toLowerCase();
  const s = !email ? "idle" : !settled || !LOOKS_RIGHT.test(email) ? "checking" : taken.includes(email) ? "taken" : "ok";
  return (
    <>
      <span className="live" data-s={s}>
        <input ref={ref} name="email" type="email" {...input} aria-invalid={s === "taken" || undefined} onInput={(e) => setV(e.currentTarget.value)} />
        {s === "checking" && <svg className="live-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden><path d="M12 4a8 8 0 0 1 8 8" /></svg>}
        {s === "ok" && <svg className="live-ok" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="11" fill="currentColor" /><path d="m7.5 12.3 3 3 6-6.4" fill="none" stroke="var(--surface-solid)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </span>
      <span role="status" className="live-note">{s === "taken" && t("This email already has a login here.")}</span>
    </>
  );
}
