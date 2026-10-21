"use client";

import { useEffect, useRef, useState } from "react";

// Animates a number towards `to` (ease-out) whenever it changes. With
// `fromZero` the first render counts up from 0 too. Reduced motion jumps straight there.
export function useCountUp(to: number, ms = 700, fromZero = false) {
  const [v, setV] = useState(fromZero ? 0 : to);
  const from = useRef(fromZero ? 0 : to);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (reduce || start === to) {
      setV(to);
      from.current = to;
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const val = start + (to - start) * (1 - Math.pow(1 - p, 3));
      setV(val);
      from.current = val;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}
