// Workspace dashboard layout: which sections show (separately for the team and
// for client logins), in what order, which four metrics are headline cards,
// and what the dashboard opens on. Stored on orgs.layout; always sanitised.

export const SECTIONS = [
  { key: "headline", label: "Headline numbers", hint: "Four big cards with trends" },
  { key: "metrics", label: "More metrics", hint: "Compact row with everything else" },
  { key: "insights", label: "Highlights", hint: "Plain-language changes worth knowing" },
  { key: "chart", label: "Performance chart", hint: "Daily spend, results, cost, ROAS, CTR" },
  { key: "sources", label: "By source", hint: "Spend share and cost per platform" },
  { key: "funnel", label: "Funnel", hint: "Impressions → clicks → results" },
  { key: "clients", label: "Clients table", hint: "Agency overview only" },
  { key: "campaigns", label: "Campaigns table", hint: "Every campaign in the period" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];

export const METRICS = [
  { key: "spend", label: "Ad spend" },
  { key: "results", label: "Results" },
  { key: "cpr", label: "Cost per result" },
  { key: "revenue", label: "Revenue" },
  { key: "roas", label: "ROAS" },
  { key: "leads", label: "Leads" },
  { key: "purchases", label: "Purchases" },
  { key: "messages", label: "Conversations" },
  { key: "impr", label: "Impressions" },
  { key: "clicks", label: "Clicks" },
  { key: "ctr", label: "CTR" },
  { key: "cpc", label: "CPC" },
  { key: "cpm", label: "CPM" },
] as const;
export type MetricKey = (typeof METRICS)[number]["key"];

export const CHART_MODES = [
  { key: "spend", label: "Spend" },
  { key: "results", label: "Results" },
  { key: "cpr", label: "Cost / result" },
  { key: "roas", label: "ROAS" },
  { key: "ctr", label: "CTR" },
] as const;
export type ChartMode = (typeof CHART_MODES)[number]["key"];

export const RANGE_KEYS = ["7d", "14d", "30d", "90d", "mtd", "lastmonth"] as const;

export const RESULT_TYPES = [
  { key: "all", label: "All conversions" },
  { key: "leads", label: "Leads" },
  { key: "purchases", label: "Purchases" },
  { key: "messages", label: "Conversations" },
] as const;
export type ResultType = (typeof RESULT_TYPES)[number]["key"];

export type Layout = {
  order: SectionKey[];
  team: SectionKey[]; // visible to owner/admin
  clients: SectionKey[]; // visible to client logins
  headline: MetricKey[]; // exactly 4
  range: (typeof RANGE_KEYS)[number];
  chart: ChartMode;
};

export const DEFAULT_LAYOUT: Layout = {
  order: SECTIONS.map((s) => s.key),
  team: SECTIONS.map((s) => s.key),
  clients: ["headline", "metrics", "insights", "chart", "sources", "funnel", "campaigns"],
  headline: ["spend", "results", "cpr", "roas"],
  range: "30d",
  chart: "spend",
};

const SECTION_KEYS = new Set<string>(SECTIONS.map((s) => s.key));
const METRIC_KEYS = new Set<string>(METRICS.map((m) => m.key));
const CHART_KEYS = new Set<string>(CHART_MODES.map((c) => c.key));
const RANGE_SET = new Set<string>(RANGE_KEYS);
const isIn = (set: Set<string>, v: unknown): v is string => typeof v === "string" && set.has(v);

export function sanitizeLayout(raw: unknown): Layout {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof Layout, unknown>>;
  const keys = (v: unknown) => (Array.isArray(v) ? v.filter((x) => isIn(SECTION_KEYS, x)) : null) as SectionKey[] | null;
  const order = keys(r.order) ?? DEFAULT_LAYOUT.order;
  // Any section missing from a saved order is appended, so new sections appear.
  const fullOrder = [...new Set([...order, ...DEFAULT_LAYOUT.order])];
  const headline = (Array.isArray(r.headline) ? r.headline.filter((x) => isIn(METRIC_KEYS, x)) : []) as MetricKey[];
  const uniqueHeadline = [...new Set(headline)];
  for (const k of DEFAULT_LAYOUT.headline) if (uniqueHeadline.length < 4 && !uniqueHeadline.includes(k)) uniqueHeadline.push(k);
  return {
    order: fullOrder,
    team: keys(r.team) ?? DEFAULT_LAYOUT.team,
    clients: keys(r.clients) ?? DEFAULT_LAYOUT.clients,
    headline: uniqueHeadline.slice(0, 4),
    range: isIn(RANGE_SET, r.range) ? (r.range as Layout["range"]) : DEFAULT_LAYOUT.range,
    chart: isIn(CHART_KEYS, r.chart) ? (r.chart as ChartMode) : DEFAULT_LAYOUT.chart,
  };
}

// The sections a given viewer sees, in order.
export function visibleSections(layout: Layout, role: "owner" | "admin" | "client") {
  const allowed = new Set(role === "client" ? layout.clients : layout.team);
  return layout.order.filter((k) => allowed.has(k));
}
