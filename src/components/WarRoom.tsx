"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Spark } from "@/components/Kpis";
import { useDateLocale, useT } from "@/lib/i18n/client";
import { money } from "@/lib/format";
import type { WarSnapshot } from "@/lib/warroom";
import { BrandMark } from "./BrandMark";

const REFRESH_S = 120;

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.22].forEach((at, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i ? 660 : 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.22);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {}
}

export function WarRoom({ snap, logo, brand, workspace }: { snap: WarSnapshot; logo: string | null; brand: string; workspace: string }) {
  const t = useT();
  const locale = useDateLocale();
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [left, setLeft] = useState(REFRESH_S);
  const [sound, setSound] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const cur = snap.currency;

  useEffect(() => {
    try {
      setSound(localStorage.getItem("war-sound") === "1");
    } catch {}
  }, []);

  // Tick every second: the clock, "updated X ago" and the countdown to the next check.
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => {
      setNow(Date.now());
      setLeft((l) => (l <= 1 ? REFRESH_S : l - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESH_S * 1000);
    return () => clearInterval(id);
  }, [router]);
  useEffect(() => {
    setLeft(REFRESH_S);
  }, [snap.generatedAt]);

  // Anything critical that wasn't there on the last check gets a banner (and a chime if sound is on).
  const critical = useMemo(() => {
    const items = new Map<string, string>();
    for (const a of snap.alerts) if (a.tone === "bad") items.set(`a:${a.key}`, a.client ? `${a.client}: ${a.title}` : a.title);
    for (const c of snap.clients) if (c.status === "bad") items.set(`c:${c.id}:${c.reasons[0] ?? ""}`, `${c.name}: ${c.reasons[0] ?? t("needs attention")}`);
    return items;
  }, [snap, t]);
  useEffect(() => {
    if (seen.current) {
      const fresh = [...critical].filter(([k]) => !seen.current!.has(k));
      if (fresh.length) {
        setFlash(fresh[0][1]);
        if (sound) beep();
        const id = setTimeout(() => setFlash(null), 12_000);
        seen.current = new Set(critical.keys());
        return () => clearTimeout(id);
      }
    }
    seen.current = new Set(critical.keys());
  }, [critical, sound]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem("war-sound", next ? "1" : "0");
    } catch {}
    if (next) beep();
  };

  const clock = now ? new Date(now).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : "";
  const syncAgo = snap.lastSyncAt && now ? Math.max(0, Math.round((now - Date.parse(snap.lastSyncAt)) / 60_000)) : null;
  const ago = (m: number) => (m < 1 ? t("just now") : m < 60 ? t("{n} min ago", { n: m }) : t("{n} h ago", { n: Math.floor(m / 60) }));
  const counts = { bad: 0, warn: 0, ok: 0 };
  for (const c of snap.clients) counts[c.status]++;

  const byNow = snap.typical ? snap.typical.spend * snap.dayFraction : null;
  const pacePct = byNow && snap.dayFraction > 0.2 ? snap.today.spend / byNow : null;
  const cpr = snap.today.results ? snap.today.spend / snap.today.results : null;
  const typicalCpr = snap.typical && snap.typical.results ? snap.typical.spend / snap.typical.results : null;
  const scale = Math.max(1.5, snap.typical ? snap.today.spend / snap.typical.spend : 0, 1);
  const pos = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;

  return (
    <div className="tv-frame war-frame">
      <header className="tv-top">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={workspace} className="brand-logo on-light" style={{ maxHeight: 40 }} />
        ) : (
          <span className="brand"><BrandMark /><span className="brand-name">{workspace}</span></span>
        )}
        <div className="war-health" role="status">
          <i className={`war-dot ${snap.health}`} aria-hidden />
          <span>
            {snap.health === "failing" ? t("A connection is failing") : snap.health === "stale" ? t("Data is getting old") : t("Live")}
            {syncAgo != null && <> · {t("synced {when}", { when: ago(syncAgo) })}</>}
            {" · "}{t("next check in {s}s", { s: left })}
          </span>
        </div>
        <div className="row" style={{ alignItems: "center" }}>
          <span className="tv-clock">{clock}</span>
          <button type="button" className="btn secondary sm" onClick={toggleSound} aria-pressed={sound}>{sound ? t("Sound on") : t("Sound off")}</button>
          <button type="button" className="btn secondary sm" onClick={() => router.refresh()}>{t("Refresh")}</button>
          <button type="button" className="btn secondary sm" onClick={() => document.documentElement.requestFullscreen?.()}>{t("Full screen")}</button>
        </div>
      </header>

      {flash && (
        <div className="war-flash" role="alert">
          <b>{t("New")}</b> {flash}
        </div>
      )}

      <div className="war-body">
        <section className="war-kpis" aria-label={t("Today")}>
          <div className="tv-stat war-main">
            <span>{t("Spend today")} · {snap.weekday}</span>
            <b>{money(snap.today.spend, cur, { compact: true })}</b>
            {snap.typical && (
              <div className="war-pace" aria-hidden>
                <i className="fill" style={{ width: pos(snap.today.spend / snap.typical.spend) }} />
                <i className="mark time" style={{ insetInlineStart: pos(snap.dayFraction) }} />
                <i className="mark full" style={{ insetInlineStart: pos(1) }} />
              </div>
            )}
            <small className={pacePct != null ? (pacePct >= 0.85 ? "good" : "warn") : ""}>
              {pacePct != null
                ? t("{pct}% of what a typical {day} reaches by now", { pct: Math.round(pacePct * 100), day: snap.weekday })
                : snap.typical
                  ? t("A typical {day} reaches {amount}", { day: snap.weekday, amount: money(snap.typical.spend, cur, { compact: true }) })
                  : t("Not enough history yet for a typical day")}
              {snap.dayBudget ? ` · ${t("daily budget {amount}", { amount: money(snap.dayBudget, cur, { compact: true }) })}` : ""}
            </small>
          </div>
          <div className="tv-stat">
            <span>{t("Results today")}</span>
            <b>{Math.round(snap.today.results).toLocaleString("en-US")}</b>
            <small>{snap.typical ? t("typical day: {n}", { n: Math.round(snap.typical.results).toLocaleString("en-US") }) : ""}</small>
          </div>
          <div className="tv-stat">
            <span>{t("Cost per result")}</span>
            <b>{cpr != null ? money(cpr, cur) : "–"}</b>
            <small className={cpr != null && typicalCpr != null ? (cpr <= typicalCpr * 1.1 ? "good" : "warn") : ""}>
              {typicalCpr != null ? t("typical: {amount}", { amount: money(typicalCpr, cur) }) : ""}
            </small>
          </div>
          <div className="tv-stat war-counts">
            <span>{t("Clients")}</span>
            <div className="war-count-row">
              <span className="bad"><b>{counts.bad}</b> {t("critical")}</span>
              <span className="warn"><b>{counts.warn}</b> {t("watch")}</span>
              <span className="ok"><b>{counts.ok}</b> {t("fine")}</span>
            </div>
          </div>
        </section>

        <section className="war-tiles" aria-label={t("Clients")}>
          {snap.clients.length === 0 && <p className="muted">{t("No client has spent anything recently.")}</p>}
          {snap.clients.map((c) => {
            const ratio = c.typicalSpend > 0 ? c.spendToday / c.typicalSpend : null;
            const cprBad = c.cprGoal != null && c.cprWeek != null && c.cprWeek > c.cprGoal * 1.1;
            return (
              <Link key={c.id} href={`/app/clients/${c.slug}`} className={`war-tile ${c.status}`}>
                <div className="war-tile-head">
                  <i className={`war-dot ${c.status}`} aria-hidden />
                  <b>{c.name}</b>
                  <span className="sr-only">{t(c.status === "bad" ? "critical" : c.status === "warn" ? "watch" : "fine")}</span>
                </div>
                <div className="war-tile-num">{money(c.spendToday, cur, { compact: true })}</div>
                <div className="war-tile-sub">
                  {Math.round(c.resultsToday).toLocaleString("en-US")} {t("results")}
                  {c.cprWeek != null && <span className={cprBad ? "bad" : ""}> · {t("{amount} / result (7d)", { amount: money(c.cprWeek, cur) })}</span>}
                </div>
                {ratio != null && (
                  <div className="war-mini" aria-hidden>
                    <i style={{ width: `${Math.min(100, (ratio / 1.5) * 100)}%` }} />
                    <em style={{ insetInlineStart: `${(snap.dayFraction / 1.5) * 100}%` }} />
                  </div>
                )}
                <Spark values={c.trend} className="spark war" />
                {c.reasons[0] && <div className="war-reason">{c.reasons[0]}</div>}
              </Link>
            );
          })}
        </section>

        <aside className="war-feed" aria-label={t("Needs attention")}>
          <h2>{t("Needs attention")}</h2>
          {snap.alerts.length === 0 ? (
            <p className="war-clear">{t("All clear. Nothing needs anyone right now.")}</p>
          ) : (
            <ul>
              {snap.alerts.map((a) => (
                <li key={a.key} className={a.tone}>
                  {a.client && <span className="who">{a.client}</span>}
                  <b>{a.title}</b>
                  {a.detail && <small>{a.detail}</small>}
                </li>
              ))}
            </ul>
          )}
          {snap.upcoming.length > 0 && (
            <>
              <h2>{t("Coming up")}</h2>
              <ul className="war-up">
                {snap.upcoming.map((u) => (
                  <li key={u.label}>
                    <b>{u.label}</b>
                    <small>{u.daysAway === 0 ? t("now") : u.daysAway === 1 ? t("tomorrow") : t("in {n} days", { n: u.daysAway })}</small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
