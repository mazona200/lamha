import { change, count, money, pct, ratio, safeDiv } from "@/lib/format";
import type { Metrics } from "@/lib/queries";

type Tile = {
  label: string;
  value: string;
  delta: number | null;
  // For cost metrics, going down is good.
  lowerIsBetter?: boolean;
  hero?: boolean;
  // Hide when the client doesn't track this at all (zero in both periods).
  optional?: boolean;
  empty?: boolean;
};

function Delta({ d, lowerIsBetter }: { d: number | null; lowerIsBetter?: boolean }) {
  if (d == null) return <div className="delta">No previous data</div>;
  const good = lowerIsBetter ? d < 0 : d > 0;
  const arrow = d > 0 ? "▲" : d < 0 ? "▼" : "•";
  return (
    <div className="delta">
      <span className={d === 0 ? "" : good ? "up" : "down"}>
        {arrow} {Math.abs(d * 100).toFixed(1)}%
      </span>{" "}
      vs previous period
    </div>
  );
}

export function Kpis({ cur, prev }: { cur: Metrics; prev: Metrics }) {
  const cpr = (m: Metrics) => safeDiv(m.spend, m.conversions);
  const ctr = (m: Metrics) => safeDiv(m.clicks, m.impressions);
  const cpc = (m: Metrics) => safeDiv(m.spend, m.clicks);
  const cpm = (m: Metrics) => safeDiv(m.spend, m.impressions) * 1000;
  const roas = (m: Metrics) => safeDiv(m.revenue, m.spend);

  const none = (k: keyof Metrics) => !cur[k] && !prev[k];
  const tiles: Tile[] = [
    { label: "Ad spend", value: money(cur.spend, { compact: true }), delta: change(cur.spend, prev.spend), hero: true },
    { label: "Results", value: count(cur.conversions), delta: change(cur.conversions, prev.conversions) },
    { label: "Cost per result", value: money(cpr(cur)), delta: change(cpr(cur), cpr(prev)), lowerIsBetter: true },
    { label: "Revenue (tracked)", value: money(cur.revenue, { compact: true }), delta: change(cur.revenue, prev.revenue), optional: true, empty: none("revenue") },
    { label: "ROAS", value: ratio(roas(cur)), delta: change(roas(cur), roas(prev)), optional: true, empty: none("revenue") },
    { label: "Leads", value: count(cur.leads), delta: change(cur.leads, prev.leads), optional: true, empty: none("leads") },
    { label: "Purchases", value: count(cur.purchases), delta: change(cur.purchases, prev.purchases), optional: true, empty: none("purchases") },
    { label: "Messages", value: count(cur.messages), delta: change(cur.messages, prev.messages), optional: true, empty: none("messages") },
    { label: "Impressions", value: count(cur.impressions), delta: change(cur.impressions, prev.impressions) },
    { label: "Clicks", value: count(cur.clicks), delta: change(cur.clicks, prev.clicks) },
    { label: "CTR", value: pct(ctr(cur)), delta: change(ctr(cur), ctr(prev)) },
    { label: "CPC", value: money(cpc(cur)), delta: change(cpc(cur), cpc(prev)), lowerIsBetter: true },
    { label: "CPM", value: money(cpm(cur)), delta: change(cpm(cur), cpm(prev)), lowerIsBetter: true },
  ];

  return (
    <section className="kpis" aria-label="Key metrics">
      {tiles.filter((t) => !(t.optional && t.empty)).map((t) => (
        <div key={t.label} className={`kpi${t.hero ? " hero" : ""}`}>
          <div className="label">{t.label}</div>
          <div className="value num">{t.value}</div>
          <Delta d={t.delta} lowerIsBetter={t.lowerIsBetter} />
        </div>
      ))}
    </section>
  );
}
