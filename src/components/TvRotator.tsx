"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { dirOf } from "@/lib/i18n";
import { useDateLocale, useLang, useT } from "@/lib/i18n/client";
import { BrandMark } from "./BrandMark";

const SLIDE_MS = 12_000;
const REFRESH_MS = 10 * 60_000;

// Cycles through slides, refreshes data every 10 minutes, and offers a
// full-screen button. Arrow keys / space to step; P to pause.
export function TvRotator({ slides, logo, brand, workspace }: { slides: React.ReactNode[]; logo: string | null; brand: string; workspace: string }) {
  const t = useT();
  const locale = useDateLocale();
  const rtl = dirOf(useLang()) === "rtl";
  const router = useRouter();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState("");

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(id);
  }, [paused, slides.length]);
  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(id);
  }, [router]);
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [locale]);
  useEffect(() => {
    // In Arabic the next slide is to the left.
    const next = rtl ? "ArrowLeft" : "ArrowRight";
    const prev = rtl ? "ArrowRight" : "ArrowLeft";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === next || e.key === " ") setI((x) => (x + 1) % slides.length);
      else if (e.key === prev) setI((x) => (x - 1 + slides.length) % slides.length);
      else if (e.key.toLowerCase() === "p") setPaused((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length, rtl]);

  return (
    <div className="tv-frame">
      <header className="tv-top">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={workspace} className="brand-logo on-light" style={{ maxHeight: 40 }} />
        ) : (
          <span className="brand"><BrandMark /><span className="brand-name">{workspace}</span></span>
        )}
        <div className="tv-dots" aria-hidden>
          {slides.map((_, k) => <i key={k} className={k === i ? "on" : ""} />)}
        </div>
        <div className="row" style={{ alignItems: "center" }}>
          <span className="tv-clock">{now}</span>
          <button type="button" className="btn secondary sm" onClick={() => setPaused((p) => !p)}>{paused ? t("Play") : t("Pause")}</button>
          <button type="button" className="btn secondary sm" onClick={() => document.documentElement.requestFullscreen?.()}>{t("Full screen")}</button>
        </div>
      </header>
      <div className="tv-stage" key={i}>{slides[i]}</div>
      {!paused && <div className="tv-progress" key={`p${i}`} style={{ animationDuration: `${SLIDE_MS}ms` }} />}
    </div>
  );
}
