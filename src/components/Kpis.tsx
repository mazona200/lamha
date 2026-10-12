import { change, count, money, pct, ratio, safeDiv } from "@/lib/format";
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
};

export function Spark({ values, className = "spark" }: { values: number[]; className?: string }) {
  const pts = values.map((v) => (Number.isFinite(v) ? v : 0));
  if (pts.length < 2) return null;
  const max = Math.max(...pts);
  const min = Math.min(...pts);
  const w = 96;
  const h = 28;
  const x = (i: number) => (i / (pts.length - 1)) * w;
  const y = (v: number) => (max === min ? h / 2 : h - 2 - ((v - min) / (max - min)) * (h - 4));
  const d = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  // Server-rendered, so a random id is stable (no hydration).
  const id = `sp${Math.random().toString(36).slice(2, 9)}`;
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} aria-hidden preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${d}L${w},${h}L0,${h}Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Delta({ d, lowerIsBetter, neutral }: { d: number | null; lowerIsBetter?: boolean; neutral?: boolean }) {
  if (d == null) return <span className="delta">New</span>;
  const good = lowerIsBetter ? d < 0 : d > 0;
  const cls = neutral || Math.abs(d) < 0.005 ? "" : good ? "good" : "bad";
  return (
    <span className={`delta ${cls}`} title="Change vs previous period">
      {d > 0 ? "↑" : d < 0 ? "↓" : ""}
      {Math.abs(d * 100).toFixed(1)}%
    </span>
  );
}

export function Kpis({
  cur,
  prev,
  days,
  currency,
  headline: chosen = ["spend", "results", "cpr", "roas"],
  showHeadline = true,
  showStrip = true,
}: {
  cur: Metrics;
  prev: Metrics;
  days: Metrics[];
  currency: string;
  headline?: string[];
  showHeadline?: boolean;
  showStrip?: boolean;
}) {
  const defs: Def[] = [
    { key: "spend", label: "Ad spend", value: (m) => m.spend, fmt: (n) => money(n, currency, { compact: true }), primary: true, neutral: true },
    { key: "results", label: "Results", value: (m) => m.conversions, fmt: count },
    { key: "cpr", label: "Cost per result", value: (m) => safeDiv(m.spend, m.conversions), fmt: (n) => money(n, currency), lowerIsBetter: true },
    { key: "revenue", label: "Revenue", value: (m) => m.revenue, fmt: (n) => money(n, currency, { compact: true }), optional: (m) => m.revenue },
    { key: "roas", label: "ROAS", value: (m) => safeDiv(m.revenue, m.spend), fmt: ratio, optional: (m) => m.revenue },
    { key: "leads", label: "Leads", value: (m) => m.leads, fmt: count, optional: (m) => m.leads },
    { key: "purchases", label: "Purchases", value: (m) => m.purchases, fmt: count, optional: (m) => m.purchases },
    { key: "messages", label: "Conversations", value: (m) => m.messages, fmt: count, optional: (m) => m.messages },
    { key: "impr", label: "Impressions", value: (m) => m.impressions, fmt: count },
    { key: "clicks", label: "Clicks", value: (m) => m.clicks, fmt: count },
    { key: "ctr", label: "CTR", value: (m) => safeDiv(m.clicks, m.impressions), fmt: (n) => pct(n) },
    { key: "cpc", label: "CPC", value: (m) => safeDiv(m.spend, m.clicks), fmt: (n) => money(n, currency), lowerIsBetter: true },
    { key: "cpm", label: "CPM", value: (m) => safeDiv(m.spend, m.impressions) * 1000, fmt: (n) => money(n, currency), lowerIsBetter: true },
  ];

  const tracked = (d: Def) => !d.optional || Boolean(d.optional(cur) || d.optional(prev));
  // The four chosen headline metrics always get the big cards — exactly as
  // picked. One this data doesn't track shows "Not tracked" instead of being
  // silently replaced.
  const headline = [...new Set(chosen)].filter((k) => defs.some((d) => d.key === k)).slice(0, 4);
  const big = headline.map((k) => defs.find((d) => d.key === k)!);
  const rest = defs.filter((d) => tracked(d) && !headline.includes(d.key));

  return (
    <section className="stack" style={{ gap: 14 }} aria-label="Key metrics">
      {showHeadline && <div className="kpis kpis-4">
        {big.map((d) => {
          const v = d.value(cur);
          const p = d.value(prev);
          if (!tracked(d)) {
            return (
              <div key={d.key} className="kpi">
                <div className="top">
                  <span className="label">{d.label}</span>
                </div>
                <div className="value num subtle">–</div>
                <div className="foot">
                  <span className="prev">Not tracked here</span>
                </div>
              </div>
            );
          }
          return (
            <div key={d.key} className={`kpi${d.primary ? " primary" : ""}`}>
              <div className="top">
                <span className="label">{d.label}</span>
                <Delta d={change(v, p)} lowerIsBetter={d.lowerIsBetter} neutral={d.neutral} />
              </div>
              <div className="value num">{d.fmt(v)}</div>
              <div className="foot">
                <span className="prev num">Prev. {d.fmt(p)}</span>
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
            <div key={d.key} className="metric">
              <span className="label">{d.label}</span>
              <span className="value num">{d.fmt(v)}</span>
              <Delta d={change(v, d.value(prev))} lowerIsBetter={d.lowerIsBetter} neutral={d.neutral} />
            </div>
          );
        })}
      </div>}
    </section>
  );
}
