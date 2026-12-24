import { useId } from "react";
import { MetricTrigger } from "./MetricExplorer";
import { change, count, money, pct, ratio, safeDiv } from "@/lib/format";
import type { T } from "@/lib/i18n";
import type { Widgets } from "@/lib/layout";
import type { Metrics } from "@/lib/queries";

type Def = {
  key: string;
  label: string;
  value: (m: Metrics) => number;
  fmt: (n: number) => string;
  lowerIsBetter?: boolean;
  // Hidden when the workspace doesn't track it (zero in both periods).
  optional?: (m: Metrics) => number;
  primary?: boolean;
  // Spend going up is neither good nor bad.
  neutral?: boolean;
  // One sentence on where the number comes from; the full story is in <AttributionNote>.
  hint?: string;
};

export function Spark({ values, className = "spark" }: { values: number[]; className?: string }) {
  const pts = values.map((v) => (Number.isFinite(v) ? v : 0));
  // A line through one or two active days reads as a misleading spike.
  if (pts.filter((v) => v !== 0).length < 3) return null;
  const max = Math.max(...pts);
  const min = Math.min(...pts);
  const w = 96;
  const h = 28;
  const x = (i: number) => (i / (pts.length - 1)) * w;
  const y = (v: number) => (max === min ? h / 2 : h - 2 - ((v - min) / (max - min)) * (h - 4));
  const d = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  // useId is the same on the server and in the browser, so this also hydrates cleanly.
  const id = `sp${useId().replace(/:/g, "")}`;
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} aria-hidden preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path className="spark-fill" d={`${d}L${w},${h}L0,${h}Z`} fill={`url(#${id})`} />
      <path className="spark-line" pathLength={1} d={d} fill="none" stroke="var(--accent)" strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function tone(d: number | null, lowerIsBetter?: boolean, neutral?: boolean) {
  if (d == null || neutral || Math.abs(d) < 0.005) return "";
  return (lowerIsBetter ? d < 0 : d > 0) ? "good" : "bad";
}

// "Ring" KPI style: this period as a share of the previous one.
function Ring({ v, p, cls, t }: { v: number; p: number; cls: string; t: T }) {
  const share = p > 0 ? v / p : null;
  const r = 26;
  const c = 2 * Math.PI * r;
  const fill = share == null ? 0 : Math.min(1, share);
  const color = cls === "good" ? "var(--good)" : cls === "bad" ? "var(--bad)" : "var(--accent)";
  return (
    <svg className="kpi-ring-svg" viewBox="0 0 64 64" role="img" aria-label={share == null ? t("No previous period") : t("{pct}% of the previous period", { pct: Math.round(share * 100) })}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="7" />
      <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${c * fill} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="36" textAnchor="middle" className="kpi-ring-text">{share == null ? "–" : `${Math.round(share * 100)}%`}</text>
    </svg>
  );
}

function Delta({ d, lowerIsBetter, neutral, t }: { d: number | null; lowerIsBetter?: boolean; neutral?: boolean; t: T }) {
  // Nothing to compare with (no earlier data): show no badge rather than "New".
  if (d == null || !Number.isFinite(d)) return null;
  const cls = tone(d, lowerIsBetter, neutral);
  return (
    <span className={`delta ${cls}`} title={t("Change vs previous period")}>
      {d > 0 ? "↑" : d < 0 ? "↓" : ""}
      {Math.abs(d * 100).toFixed(1)}%
    </span>
  );
}

const hasPrev = (p: number) => Number.isFinite(p) && p !== 0;

export function Kpis({
  cur,
  prev,
  days,
  currency,
  headline: chosen = ["spend", "results", "cpr", "roas"],
  showHeadline = true,
  showStrip = true,
  look = "classic",
  goals,
  t,
}: {
  cur: Metrics;
  prev: Metrics;
  days: Metrics[];
  currency: string;
  headline?: string[];
  showHeadline?: boolean;
  showStrip?: boolean;
  look?: Widgets["kpi"];
  // One client's goals: shown on the cost-per-result and ROAS cards.
  goals?: { targetCpr: number | null; targetRoas: number | null };
  t: T;
}) {
  const goalLine = (key: string, v: number) => {
    const target = key === "cpr" ? goals?.targetCpr : key === "roas" ? goals?.targetRoas : null;
    if (!target || !Number.isFinite(v)) return null;
    const ok = key === "cpr" ? v <= target * 1.1 : v >= target * 0.9;
    const fmt = key === "cpr" ? money(target, currency) : ratio(target);
    return <span className={`kpi-goal ${ok ? "good" : "bad"}`}>{t(ok ? "✓ On goal · goal {goal}" : key === "cpr" ? "Above goal · goal {goal}" : "Below goal · goal {goal}", { goal: fmt })}</span>;
  };
  const defs: Def[] = [
    { key: "spend", label: t("Ad spend"), value: (m) => m.spend, fmt: (n) => money(n, currency, { compact: true }), primary: true, neutral: true, hint: t("From the ad platform, per ad account’s own day, converted to {currency} at that day’s rate.", { currency }) },
    { key: "results", label: t("Results"), value: (m) => m.conversions, fmt: count, hint: t("Counted by the platform inside its own attribution window. Recent days can still change.") },
    { key: "cpr", label: t("Cost per result"), value: (m) => safeDiv(m.spend, m.conversions), fmt: (n) => money(n, currency), lowerIsBetter: true },
    { key: "revenue", label: t("Revenue"), value: (m) => m.revenue, fmt: (n) => money(n, currency, { compact: true }), optional: (m) => m.revenue, hint: t("What the ad platform says the ads brought in: its view, not the store’s own orders.") },
    { key: "roas", label: t("ROAS"), value: (m) => safeDiv(m.revenue, m.spend), fmt: ratio, optional: (m) => m.revenue, hint: t("Platform-reported revenue divided by spend. The true ROAS card uses the store’s own orders.") },
    { key: "leads", label: t("Leads"), value: (m) => m.leads, fmt: count, optional: (m) => m.leads },
    { key: "purchases", label: t("Purchases"), value: (m) => m.purchases, fmt: count, optional: (m) => m.purchases },
    { key: "messages", label: t("Conversations"), value: (m) => m.messages, fmt: count, optional: (m) => m.messages },
    { key: "impr", label: t("Impressions"), value: (m) => m.impressions, fmt: count },
    { key: "clicks", label: t("Clicks"), value: (m) => m.clicks, fmt: count },
    { key: "ctr", label: t("CTR"), value: (m) => safeDiv(m.clicks, m.impressions), fmt: (n) => pct(n) },
    { key: "cpc", label: t("CPC"), value: (m) => safeDiv(m.spend, m.clicks), fmt: (n) => money(n, currency), lowerIsBetter: true },
    { key: "cpm", label: t("CPM"), value: (m) => safeDiv(m.spend, m.impressions) * 1000, fmt: (n) => money(n, currency), lowerIsBetter: true },
  ];

  const tracked = (d: Def) => !d.optional || Boolean(d.optional(cur) || d.optional(prev));
  // The four chosen headline metrics always get the big cards — exactly as
  // picked. One this data doesn't track shows "Not tracked" instead of being
  // silently replaced.
  const headline = [...new Set(chosen)].filter((k) => defs.some((d) => d.key === k)).slice(0, 4);
  const big = headline.map((k) => defs.find((d) => d.key === k)!);
  const rest = defs.filter((d) => tracked(d) && !headline.includes(d.key));

  return (
    <section className="stack" style={{ gap: 14 }} aria-label={t("Key metrics")}>
      {showHeadline && <div className="kpis kpis-4">
        {big.map((d) => {
          const v = d.value(cur);
          const p = d.value(prev);
          if (!tracked(d)) {
            return (
              <div key={d.key} className="kpi kpi-untracked">
                <div className="top">
                  <span className="label">{d.label}</span>
                </div>
                <div className="value num subtle">–</div>
                <div className="foot">
                  <span className="prev">{t("Not tracked here")}</span>
                </div>
              </div>
            );
          }
          const delta = change(v, p);
          const cls = `kpi${d.primary ? " primary" : ""} kpi-${look}`;
          const top = (
            <div className="top">
              <span className="label">{d.label}{d.hint && <span className="info-dot" title={d.hint} aria-label={d.hint}>i</span>}</span>
              <Delta d={delta} lowerIsBetter={d.lowerIsBetter} neutral={d.neutral} t={t} />
            </div>
          );
          if (look === "ring") {
            return (
              <div key={d.key} className={`${cls} kpi-explorable`}>
                <MetricTrigger metric={d.key} label={d.label} />
                <Ring v={v} p={p} cls={tone(delta, d.lowerIsBetter, d.neutral)} t={t} />
                <div className="kpi-ring-body">
                  {top}
                  <div className="value num">{d.fmt(v)}</div>
                  {goalLine(d.key, v)}
                  <span className="prev num">{hasPrev(p) ? t("Prev. {value}", { value: d.fmt(p) }) : t("No earlier data")}</span>
                </div>
              </div>
            );
          }
          if (look === "trend") {
            return (
              <div key={d.key} className={`${cls} kpi-explorable`}>
                <MetricTrigger metric={d.key} label={d.label} />
                {top}
                <div className="value num">{d.fmt(v)}</div>
                {goalLine(d.key, v)}
                <span className="prev num">{hasPrev(p) ? t("Prev. {value}", { value: d.fmt(p) }) : t("No earlier data")}</span>
                <Spark values={days.map(d.value)} className="spark-fill" />
              </div>
            );
          }
          if (look === "compare") {
            const most = Math.max(Math.abs(v), Math.abs(p)) || 1;
            return (
              <div key={d.key} className={`${cls} kpi-explorable`}>
                <MetricTrigger metric={d.key} label={d.label} />
                {top}
                <div className="value num">{d.fmt(v)}</div>
                {goalLine(d.key, v)}
                <div className="kpi-compare-bars" role="img" aria-label={t("This period {now}, previous period {before}", { now: d.fmt(v), before: d.fmt(p) })}>
                  <span>{t("Now")}</span>
                  <i style={{ width: `${(Math.abs(v) / most) * 100}%` }} />
                  <b className="num">{d.fmt(v)}</b>
                  <span>{t("Before")}</span>
                  <i className="before" style={{ width: `${(Math.abs(p) / most) * 100}%` }} />
                  <b className="num">{d.fmt(p)}</b>
                </div>
              </div>
            );
          }
          return (
            <div key={d.key} className={`${cls} kpi-explorable`}>
                <MetricTrigger metric={d.key} label={d.label} />
              {top}
              <div className="value num">{d.fmt(v)}</div>
              {goalLine(d.key, v)}
              <div className="foot">
                <span className="prev num">{hasPrev(p) ? t("Prev. {value}", { value: d.fmt(p) }) : t("No earlier data")}</span>
                <Spark values={days.map(d.value)} />
              </div>
            </div>
          );
        })}
      </div>}
      {showStrip && rest.length > 0 && <div className="metric-strip card">
        {rest.map((d) => {
          const v = d.value(cur);
          return (
            <div key={d.key} className="metric metric-explorable">
              <MetricTrigger metric={d.key} label={d.label} />
              <span className="label">{d.label}</span>
              <span className="value num">{d.fmt(v)}</span>
              <Delta d={change(v, d.value(prev))} lowerIsBetter={d.lowerIsBetter} neutral={d.neutral} t={t} />
            </div>
          );
        })}
      </div>}
      {showHeadline && <AttributionNote currency={currency} t={t} />}
    </section>
  );
}

// Why a number here can differ from the platform's own screen, in plain words.
export function AttributionNote({ currency, t }: { currency: string; t: T }) {
  const rows: [string, string][] = [
    [t("Ad spend"), t("Taken from the ad platform for each ad account’s own day (its own timezone), then converted to {currency} at that day’s exchange rate. Small gaps against the platform’s screen usually come from the exchange rate, or from days that are still being updated.", { currency })],
    [t("Results"), t("Counted by the platform inside its own attribution window (Meta’s default is 7-day click and 1-day view). Platforms keep revising recent days for a few weeks, and two platforms can each claim the same customer.")],
    [t("Revenue and ROAS"), t("Revenue is what the ad platform says the ads brought in: its view, not the store’s. Where a client’s store is connected, the true ROAS card uses the store’s own orders, which are usually lower.")],
    [t("If a number doesn’t match"), t("Check the date range and timezone first, then the attribution window in the platform’s report. If it is still off, press Sync now to fetch the latest.")],
  ];
  return (
    <details className="card attr-note">
      <summary>{t("How these numbers are counted")}</summary>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className="small muted">{v}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
