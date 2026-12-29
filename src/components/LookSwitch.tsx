"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { useT } from "@/lib/i18n/client";

export type Look = "dark" | "light";

// Dark or light. The new look spreads out in a circle from the switch, so it
// is clear what changed and why. Browsers without view transitions just switch.
export function useLook(start: Look) {
  const [look, setLook] = useState<Look>(start);
  const flip = (e: React.MouseEvent<HTMLElement>) => {
    const next: Look = look === "dark" ? "light" : "dark";
    document.cookie = `shade=${next}; path=/; max-age=31536000; samesite=lax`;
    const apply = () => flushSync(() => setLook(next));
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(
      () => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 650, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }),
      () => {},
    );
  };
  return [look, flip] as const;
}

export function LookSwitch({ look, flip }: { look: Look; flip: (e: React.MouseEvent<HTMLElement>) => void }) {
  const t = useT();
  return (
    <button type="button" className="look" role="switch" aria-checked={look === "dark"} aria-label={t("Dark look")} title={t("Dark look")} onClick={flip}>
      <i>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
          {look === "dark" ? <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor" stroke="none" /> : <><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>}
        </svg>
      </i>
    </button>
  );
}
