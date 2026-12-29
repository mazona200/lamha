"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useT } from "@/lib/i18n/client";

const HOLD_MS = 1100; // same as the fill in globals.css (.hold)

const Ring = () => <svg viewBox="0 0 24 24" aria-hidden><circle className="t" cx="12" cy="12" r="9" /><circle className="r" cx="12" cy="12" r="9" pathLength={1} /></svg>;

// Submits its form after being held for a second, for things that are hard to
// take back. Works with mouse, finger, Space and Enter. Screen readers send a
// plain click with no press before it; that counts as the confirmation.
export function HoldButton({ children, bad = false, small = false }: { children: React.ReactNode; bad?: boolean; small?: boolean }) {
  const t = useT();
  const { pending } = useFormStatus();
  const ref = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pressed = useRef(false);
  const [on, setOn] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(false), 1600);
    return () => clearTimeout(id);
  }, [hint]);

  const send = () => { setOn(false); ref.current?.form?.requestSubmit(); };
  const start = () => {
    if (pending || on) return;
    pressed.current = true;
    setOn(true);
    setHint(false);
    timer.current = setTimeout(send, HOLD_MS);
  };
  const stop = () => {
    if (!on) return;
    clearTimeout(timer.current);
    setOn(false);
    setHint(true);
  };
  const key = (e: React.KeyboardEvent) => e.key === " " || e.key === "Enter";
  const inside = <><Ring />{pending ? t("Working…") : hint ? t("Keep holding") : children}</>;
  return (
    <button
      ref={ref}
      type="button"
      className={`hold${bad ? " bad" : ""}${small ? " sm" : ""}`}
      data-on={on || pending || undefined}
      disabled={pending}
      aria-busy={pending}
      onPointerDown={(e) => { if (e.button === 0) start(); }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (key(e)) { e.preventDefault(); if (!e.repeat) start(); } }}
      onKeyUp={(e) => { if (key(e)) { e.preventDefault(); stop(); } }}
      onBlur={stop}
      onClick={() => { if (!pressed.current && !pending) send(); pressed.current = false; }}
    >
      <span>{inside}</span>
      <span className="hold-fill" aria-hidden>{inside}</span>
    </button>
  );
}
