import type { Metrics } from "./queries";

export const METRIC_LABELS = {
  spend: "Ad spend", results: "Results", cpr: "Cost per result", revenue: "Revenue",
  roas: "ROAS", leads: "Leads", purchases: "Purchases", messages: "Conversations",
  impr: "Impressions", clicks: "Clicks", ctr: "CTR", cpc: "CPC", cpm: "CPM",
} as const;
export type MetricKey = keyof typeof METRIC_LABELS;
export const metricKind = (key: MetricKey): "money" | "count" | "pct" | "ratio" =>
  ["spend", "revenue", "cpr", "cpc", "cpm"].includes(key) ? "money" : key === "roas" ? "ratio" : key === "ctr" ? "pct" : "count";
export const lowerIsBetter = (key: MetricKey) => ["cpr", "cpc", "cpm"].includes(key);

export function metricValue(m: Metrics, key: MetricKey): number {
  const divide = (a: number, b: number) => b > 0 ? a / b : NaN;
  switch (key) {
    case "results": return m.conversions;
    case "impr": return m.impressions;
    case "cpr": return divide(m.spend, m.conversions);
    case "cpc": return divide(m.spend, m.clicks);
    case "cpm": return divide(m.spend, m.impressions) * 1000;
    case "ctr": return divide(m.clicks, m.impressions);
    case "roas": return divide(m.revenue, m.spend);
    default: return m[key];
  }
}

export function metricText(m: Metrics, key: MetricKey, currency: string): string {
  const value = metricValue(m, key);
  if (!Number.isFinite(value)) return "–";
  const kind = metricKind(key);
  const num = new Intl.NumberFormat("en-US", { maximumFractionDigits: kind === "count" ? 0 : 2 }).format(value);
  return kind === "money" ? `${currency} ${num}` : kind === "pct" ? `${(value * 100).toFixed(2)}%` : kind === "ratio" ? `${value.toFixed(2)}×` : num;
}

// Recompute ratios from totals, never average daily CPA/ROAS/CTR values.
export function selectionMetrics(cur: { spend: number[]; conversions: number[]; revenue: number[]; clicks: number[]; impressions: number[] }, a: number, b: number): Metrics {
  const from = Math.min(a, b), to = Math.max(a, b);
  const sum = (values: number[]) => values.slice(from, to + 1).reduce((total, n) => total + (Number.isFinite(n) ? n : 0), 0);
  return { spend: sum(cur.spend), conversions: sum(cur.conversions), revenue: sum(cur.revenue), clicks: sum(cur.clicks), impressions: sum(cur.impressions), leads: 0, purchases: 0, messages: 0 };
}

export function selectionQuery(query: string, from: string, to: string) {
  const params = new URLSearchParams(query);
  params.set("range", "custom");
  params.set("from", from < to ? from : to);
  params.set("to", from < to ? to : from);
  params.set("explore", "campaigns");
  return `?${params}`;
}
