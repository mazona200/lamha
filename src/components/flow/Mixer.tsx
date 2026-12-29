"use client";

import { useActionState, useRef, useState } from "react";
import { saveBudgets } from "@/app/app/actions";
import { count, money } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import type { Channel } from "@/lib/mixer";

const nice = (n: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(n, 1))); return Math.ceil(n / p) * p; };

export function Mixer({ channels, currency, canSave }: { channels: Channel[]; currency: string; canSave: boolean }) {
  const t = useT();
  const start = channels.map((c) => c.budget);
  const [b, setB] = useState(start);
  const [lock, setLock] = useState(true);
  const [state, save, busy] = useActionState(saveBudgets, null);
  // The top of every fader; fixed, so faders don't shift while you drag.
  const max = useRef(nice(Math.max(...start, 1) * 1.6)).current;
  const step = Math.max(1, nice(max / 1000));
  const total = b.reduce((x, y) => x + y, 0);

  const results = (c: Channel, budget: number) => (c.model ? c.model.results30 * Math.pow(Math.max(budget, 0) / c.model.spend30, c.model.b) : 0);
  const sumOf = (list: number[]) => channels.reduce((s, c, i) => s + results(c, list[i]), 0);
  const change = sumOf(b) - sumOf(start);
  const changed = channels.filter((c, i) => Math.round(b[i]) !== Math.round(start[i]));

  const set = (i: number, raw: number) => setB((old) => {
    let v = Math.max(0, Math.min(max, Math.round(raw / step) * step));
    if (!lock) return old.map((x, j) => (j === i ? v : x));
    const T = old.reduce((x, y) => x + y, 0);
    v = Math.min(v, T);
    const rest = T - old[i];
    const left = T - v;
    if (old.length < 2) return old;
    return old.map((x, j) => (j === i ? v : rest > 0 ? (x / rest) * left : left / (old.length - 1)));
  });

  const missing = channels.filter((c) => !c.model).length;
  return (
    <form action={save} className="mix">
      <header className="mix-head">
        <div className="mix-title">
          <h1>{t("Mixer")}</h1>
          <p className="muted">{t("Push a client up and see what it likely brings, before you spend it.")}</p>
        </div>
        <div className="mix-sum"><span>{t("Monthly total")}</span><b className="num">{money(total, currency)}</b></div>
        <div className="mix-sum" aria-live="polite">
          <span>{t("Expected results")}</span>
          <b className="num">{count(Math.round(sumOf(b)))}</b>
          {Math.abs(change) >= 1 && <em className={change > 0 ? "good" : "bad"}>{change > 0 ? "+" : "−"}{count(Math.abs(Math.round(change)))}</em>}
        </div>
        <button type="button" className="btn secondary" aria-pressed={lock} onClick={() => setLock(!lock)}>{t(lock ? "Total is locked" : "Total is free")}</button>
      </header>

      <div className="mix-desk">
        {channels.map((c, i) => {
          const r = results(c, b[i]);
          const d = r - results(c, start[i]);
          const pct = (v: number) => Math.min(100, Math.max(0, (v / max) * 100));
          const drag = (e: React.PointerEvent<HTMLDivElement>) => {
            const box = e.currentTarget.getBoundingClientRect();
            set(i, (1 - (e.clientY - box.top) / box.height) * max);
          };
          return (
            <section key={c.id} className="mix-ch">
              <div><h2><bdi>{c.name}</bdi></h2><span className="small muted">{c.sources.map((s) => t(s)).join(", ") || t("No ads yet")}</span></div>
              <div className="mix-track">
                <div className="mix-vu" role="img" aria-label={t("{amount} spent this month", { amount: money(c.spent, currency) })} title={t("{amount} spent this month", { amount: money(c.spent, currency) })}>
                  <i style={{ clipPath: `inset(${100 - pct(c.spent)}% 0 0 0)` }} data-over={c.forecast > b[i] * 1.1 || undefined} />
                </div>
                <div className="mix-fader" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}>
                  <div className="mix-was" style={{ top: `${100 - pct(start[i])}%` }} />
                  <div className="mix-knob" role="slider" tabIndex={0} aria-orientation="vertical" aria-label={t("{name} monthly budget", { name: c.name })} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(b[i])} aria-valuetext={money(b[i], currency)}
                    style={{ top: `${100 - pct(b[i])}%` }}
                    onKeyDown={(e) => {
                      const k = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 50, PageDown: -50 }[e.key];
                      if (k) { e.preventDefault(); set(i, b[i] + k * step); }
                    }} />
                </div>
              </div>
              <div className="mix-out">
                <output className="num">{money(b[i], currency, { compact: b[i] >= 100000 })}</output>
                {c.model ? (
                  <span className="small num">{t("about {n} results", { n: count(Math.round(r)) })} {Math.abs(d) >= 1 && <em className={d > 0 ? "good" : "bad"}>{d > 0 ? "+" : "−"}{count(Math.abs(Math.round(d)))}</em>}</span>
                ) : (
                  <span className="small muted" title={c.why}>{t("Not enough history for an estimate")}</span>
                )}
              </div>
              <input type="hidden" name={`b${c.id}`} value={Math.round(b[i])} disabled={!changed.includes(c)} />
            </section>
          );
        })}
      </div>

      <footer className="mix-foot">
        <p className="small muted">
          {t("Estimates from each client’s last 60 days; seasons, offers and creatives change them. Saving sets the monthly budgets used here for pacing and alerts. It doesn’t change anything on Meta or Snapchat.")}
          {missing > 0 && ` ${t("{n} without an estimate aren’t in the expected results.", { n: missing })}`}
        </p>
        <div className="row">
          {state && <span className={state.ok ? "good small" : "bad small"} role="status">{state.message}</span>}
          <button type="button" className="btn ghost" onClick={() => setB(start)}>{t("Reset")}</button>
          {canSave && <button type="submit" className="btn" disabled={busy || !changed.length}>{busy ? t("Saving…") : t("Save budgets")}</button>}
        </div>
      </footer>
    </form>
  );
}
