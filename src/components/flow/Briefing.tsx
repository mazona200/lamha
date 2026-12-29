"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { resolveAlert } from "@/app/app/actions";
import type { Brief } from "@/lib/briefing";
import { useLang, useT } from "@/lib/i18n/client";

// Full-screen, one thing at a time. A <dialog>, so Escape closes it and focus stays inside.
export function Briefing({ brief: latest, onClose }: { brief: Brief; onClose: () => void }) {
  // Marking something done refreshes the page; keep the cards as they were opened.
  const [brief] = useState(latest);
  const t = useT();
  const rtl = useLang() === "ar";
  const ref = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const [under, setUnder] = useState<number | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [busy, start] = useTransition();
  const n = brief.cards.length;

  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);

  const go = useCallback((to: number, el?: HTMLElement) => {
    if (to < 0 || to >= n || to === at) return;
    const r = el?.getBoundingClientRect();
    setFrom(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight });
    setUnder(at);
    setAt(to);
  }, [at, n]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    go(at + ((e.key === "ArrowRight") !== rtl ? 1 : -1));
  };

  const card = (i: number, top: boolean) => {
    const c = brief.cards[i];
    const peak = Math.max(1, ...(c.bars ?? []));
    return (
      <article key={`${c.key}-${top}`} className={`brief-card ${c.tone}`} data-in={(top && from != null) || undefined} aria-hidden={!top || undefined} inert={!top}
        style={top && from ? ({ "--x": `${from.x}px`, "--y": `${from.y}px` } as React.CSSProperties) : undefined}
        onAnimationEnd={(e) => { if (top && e.target === e.currentTarget) setUnder(null); }}>
        {c.bars && c.bars.some(Boolean) && (
          <div className="brief-bars" aria-hidden>{c.bars.map((v, j) => <i key={j} style={{ height: `${Math.max(3, (v / peak) * 100)}%`, animationDelay: `${j * 55}ms` }} />)}</div>
        )}
        {c.ring != null && (
          <svg className="brief-ring" viewBox="0 0 100 100" role="img" aria-label={t("{pct}% of budget spent", { pct: c.ring })}>
            <circle cx="50" cy="50" r="41" />
            <circle className="v" cx="50" cy="50" r="41" pathLength={100} strokeDasharray={`${c.ring} 100`} transform="rotate(-90 50 50)" />
            <text x="50" y="55" textAnchor="middle">{c.ring}%</text>
          </svg>
        )}
        <div className="brief-text">
          <h2 tabIndex={-1}><bdi>{c.title}</bdi></h2>
          {c.body && <p><bdi>{c.body}</bdi></p>}
          <div className="brief-acts">
            {c.cta && <Link href={c.cta.href} className="brief-btn">{c.cta.label}</Link>}
            {c.alert && (
              <button type="button" className="brief-btn plain" disabled={busy || done[c.key]} onClick={() => {
                const fd = new FormData();
                Object.entries(c.alert!).forEach(([k, v]) => fd.set(k, v));
                start(async () => { await resolveAlert(fd); setDone((d) => ({ ...d, [c.key]: true })); });
              }}>{done[c.key] ? t("✓ Done, hidden for 3 days") : t("Mark as done")}</button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <dialog ref={ref} className="brief" aria-label={t("Briefing")} onKeyDown={onKey} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {under != null && under !== at && card(under, false)}
      {card(at, true)}
      <div className="brief-top">
        <ol aria-label={t("{i} of {n}", { i: at + 1, n })}>{brief.cards.map((c, i) => <li key={c.key} data-past={i <= at || undefined} />)}</ol>
        <button type="button" onClick={onClose}>{t("Close")}</button>
      </div>
      <div className="brief-nav">
        {at > 0 && <button type="button" className="brief-btn plain" onClick={(e) => go(at - 1, e.currentTarget)}>{t("Back")}</button>}
        <button type="button" className="brief-btn" autoFocus onClick={(e) => (at === n - 1 ? onClose() : go(at + 1, e.currentTarget))}>{at === n - 1 ? t("See the money move") : t("Next")}</button>
      </div>
    </dialog>
  );
}
