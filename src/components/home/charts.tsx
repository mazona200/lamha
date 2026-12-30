"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Select } from "@/components/Select";
import { count, money, safeDiv } from "@/lib/format";
import type { HomeData } from "@/lib/home";
import { dateLocale } from "@/lib/i18n";
import { useLang, useT } from "@/lib/i18n/client";
import { SOURCE_LABEL } from "@/lib/sources";
import { Donut } from "./bits";

const GREEN = "#6b7f4e";
const LIME = "#d8bd97";
const MIST = "#d2622a";
const SHARE = ["#4b5a3b", "#d2622a", "#c9a36c", "#8c9a6f", "#7a4a2a", "#e0b98a", "#5d6b7a", "#a8a08e", "#bfb5a3"];

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const PERIODS = ["7", "30", "90"];

function Period({ value, set, label }: { value: string; set: (v: string) => void; label: string }) {
  const t = useT();
  return (
    <Select className="pill" value={value} onChange={(e) => set(e.target.value)} aria-label={label}>
      {PERIODS.map((p) => <option key={p} value={p}>{t("{n} days", { n: p })}</option>)}
    </Select>
  );
}

const COLS = 8;
type Bar = { key: string; label: string; long: string; spend: number; results: number };

export function Bars({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const lang = useLang();
  const make = useMemo(() => {
    const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat(dateLocale(lang), { ...o, timeZone: "UTC" }); return (iso: string) => x.format(new Date(`${iso}T00:00:00Z`)); };
    const [mon, month, dm, wd, full] = [f({ month: "short" }), f({ month: "long", year: "numeric" }), f({ day: "numeric", month: "short" }), f({ weekday: "short" }), f({ weekday: "long", day: "numeric", month: "long" })];
    const collect = (keyOf: (d: string) => number, label: (i: number) => [string, string]): Bar[] => {
      const out = Array.from({ length: COLS }, (_, i) => { const [l, g] = label(i); return { key: String(i), label: l, long: g, spend: 0, results: 0 }; });
      for (const [d, s, r] of data.days) { const i = keyOf(d); if (i >= 0 && i < COLS) { out[i].spend += s; out[i].results += r; } }
      return out;
    };
    const ago = (d: string) => Math.round((Date.parse(data.to) - Date.parse(d)) / 864e5);
    const [y, m] = data.to.split("-").map(Number);
    return {
      day: () => collect((d) => COLS - 1 - ago(d), (i) => { const d = addDays(data.to, i - COLS + 1); return [wd(d), full(d)]; }),
      week: () => collect((d) => COLS - 1 - Math.floor(ago(d) / 7), (i) => { const e = addDays(data.to, (i - COLS + 1) * 7); return [dm(addDays(e, -6)), `${dm(addDays(e, -6))} – ${dm(e)}`]; }),
      month: () => collect((d) => { const [a, b] = d.split("-").map(Number); return COLS - 1 - ((y - a) * 12 + m - b); }, (i) => { const d = new Date(Date.UTC(y, m - 1 - (COLS - 1 - i), 1)).toISOString().slice(0, 10); return [mon(d), month(d)]; }),
    };
  }, [data, lang]);
  type Mode = keyof typeof make;
  const [mode, setMode] = useState<Mode>(() => (["month", "week"] as const).find((k) => make[k]().filter((b) => b.spend > 0).length >= 5) ?? "day");
  const bars = make[mode]();
  const [on, setOn] = useState<number | null>(null);
  const top = Math.max(...bars.map((b) => b.spend), 1);
  const used = bars.filter((b) => b.spend > 0);
  const avg = used.reduce((a, b) => a + b.spend, 0) / (used.length || 1);
  const usual = safeDiv(bars.reduce((a, b) => a + b.spend, 0), bars.reduce((a, b) => a + b.results, 0));
  const kind = (b: Bar) => { const c = safeDiv(b.spend, b.results); return !b.results || c > usual * 1.05 ? "dear" : c < usual * 0.95 ? "good" : "usual"; };
  const word = { good: t("Cheaper results"), usual: t("Usual cost"), dear: t("Costlier results") };
  const hot = on ?? COLS - 1;

  return (
    <section className="s-lc bars-tile">
      <header>
        <h3 className="s-caps">{t("Spend flow")}</h3>
        <Select className="pill" value={mode} onChange={(e) => { setMode(e.target.value as Mode); setOn(null); }} aria-label={t("Period")}>
          <option value="month">{t("Monthly")}</option><option value="week">{t("Weekly")}</option><option value="day">{t("Daily")}</option>
        </Select>
        <Link href="/app/flow" className="round" aria-label={t("See the money move")} title={t("See the money move")}><Expand /></Link>
      </header>
      <ul className="key"><li style={{ "--c": GREEN } as React.CSSProperties}>{word.good}</li><li style={{ "--c": LIME } as React.CSSProperties}>{word.usual}</li><li style={{ "--c": MIST } as React.CSSProperties}>{word.dear}</li></ul>
      <div className="bars" key={mode} onPointerLeave={() => setOn(null)}>
        <span className="bars-avg" style={{ bottom: `${(avg / top) * 88}%` }} title={t("Average {amount}", { amount: money(avg, currency) })} />
        {bars.map((b, i) => {
          const h = b.spend > 0 ? Math.max(5, (b.spend / top) * 88) : 0;
          const text = `${b.long}: ${money(b.spend, currency)}, ${t("{n} results", { n: count(b.results) })}`;
          return (
            <div key={b.key} className="bar" tabIndex={0} role="img" aria-label={text} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} style={{ "--n": i } as React.CSSProperties}>
              <i className="rest" />
              {h > 0 && <i className={`fill ${kind(b)}`} style={{ height: `${h}%` }} />}
              {on === i && (
                <div className="tip" data-end={i > COLS / 2 || undefined} style={{ bottom: `min(${h}% + 8px, 100% - 60px)` }}>
                  <span>{b.long}</span>
                  <b>{money(b.spend, currency)}</b>
                  <span>{b.results > 0 ? `${t("{n} results", { n: count(b.results) })}, ${t("{amount} each", { amount: money(b.spend / b.results, currency) })}` : t("No results")}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="bars-x" aria-hidden>{bars.map((b, i) => <span key={b.key} data-on={i === hot || undefined}>{b.label}</span>)}</div>
    </section>
  );
}

export function Share({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const [p, setP] = useState("30");
  const since = addDays(data.to, -Number(p) + 1);
  const sums = new Map<string, number>();
  for (const [d, s, v] of data.bySource) if (d >= since) sums.set(s, (sums.get(s) ?? 0) + v);
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  const parts = [...sums.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([s, v], i) => ({ key: s, label: t(SOURCE_LABEL[s as keyof typeof SOURCE_LABEL]), share: v / total, color: SHARE[i % SHARE.length] }));
  return (
    <section className="s-lc share-tile">
      <header><h3 className="s-caps">{t("Platforms")}</h3><Period value={p} set={setP} label={t("Period")} /></header>
      <ul className="key">{parts.map((x) => <li key={x.key} style={{ "--c": x.color } as React.CSSProperties}>{x.label}</li>)}</ul>
      {total > 0 ? (
        <Donut key={p} parts={parts}>
          <text className="donut-sum" x="110" y="108" textAnchor="middle">{money(total, currency, { compact: true })}</text>
          <text className="donut-sub" x="110" y="125" textAnchor="middle">{t("Spent")}</text>
        </Donut>
      ) : <p className="muted">{t("No spend in this period.")}</p>}
    </section>
  );
}

const Expand = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6" /></svg>;
