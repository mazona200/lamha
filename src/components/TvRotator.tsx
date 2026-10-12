"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const SLIDE_MS = 12_000;
const REFRESH_MS = 10 * 60_000;

// Cycles through slides, refreshes data every 10 minutes, and offers a
// full-screen button. Arrow keys / space to step; P to pause.
export function TvRotator({ slides, logo, brand, workspace }: { slides: React.ReactNode[]; logo: string | null; brand: string; workspace: string }) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState("");

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  useEffect(() => {
    const t = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") setI((x) => (x + 1) % slides.length);
      else if (e.key === "ArrowLeft") setI((x) => (x - 1 + slides.length) % slides.length);
      else if (e.key.toLowerCase() === "p") setPaused((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  return (
    <div className="tv-frame">
      <header className="tv-top">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={workspace} className="brand-logo on-light" style={{ maxHeight: 40 }} />
        ) : (
          <span className="brand"><span className="brand-mark">{brand[0]}</span><span className="brand-name">{workspace}</span></span>
        )}
        <div className="tv-dots" aria-hidden>
          {slides.map((_, k) => <i key={k} className={k === i ? "on" : ""} />)}
        </div>
        <div className="row" style={{ alignItems: "center" }}>
          <span className="tv-clock">{now}</span>
          <button type="button" className="btn secondary sm" onClick={() => setPaused((p) => !p)}>{paused ? "Play" : "Pause"}</button>
          <button type="button" className="btn secondary sm" onClick={() => document.documentElement.requestFullscreen?.()}>Full screen</button>
        </div>
      </header>
      <div className="tv-stage" key={i}>{slides[i]}</div>
      {!paused && <div className="tv-progress" key={`p${i}`} style={{ animationDuration: `${SLIDE_MS}ms` }} />}
    </div>
  );
}
