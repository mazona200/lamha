// Workspace dashboard layout: which sections show (separately for the team and
// for client logins), in what order, which four metrics are headline cards,
// and what the dashboard opens on. Stored on orgs.layout; always sanitised.

// `page`: the overview stays short (numbers, highlights, chart, clients);
// everything deeper lives on the Details page.
export const SECTIONS = [
  { key: "attention", label: "Needs attention", hint: "Overspending, broken connections, drops and missed goals", page: "overview" },
  { key: "today", label: "Today so far", hint: "Today’s live spend and where the day is heading", page: "overview" },
  { key: "headline", label: "Headline numbers", hint: "Four big cards with trends", page: "overview" },
  { key: "metrics", label: "More metrics", hint: "Compact row with everything else", page: "details" },
  { key: "insights", label: "Highlights", hint: "Plain-language changes worth knowing", page: "overview" },
  { key: "pacing", label: "Budget pacing", hint: "Month-to-date spend vs monthly budget", page: "details" },
  { key: "planner", label: "Budget planner", hint: "What a different budget would bring (one client at a time; team only)", page: "details" },
  { key: "chart", label: "Performance chart", hint: "Daily spend, results, cost, ROAS, CTR", page: "overview" },
  { key: "daily", label: "Daily breakdown", hint: "One row per day; tap a day to see just that day", page: "details" },
  { key: "sources", label: "By source", hint: "Spend share and cost per platform", page: "details" },
  { key: "funnel", label: "Funnel", hint: "Impressions → clicks → results", page: "details" },
  { key: "clients", label: "Clients table", hint: "Agency overview only", page: "overview" },
  { key: "campaigns", label: "Campaigns table", hint: "Every campaign in the period", page: "details" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];
export type ReportPage = "overview" | "details";
export const sectionPage = (k: SectionKey): ReportPage => SECTIONS.find((s) => s.key === k)?.page ?? "overview";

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

export const RANGE_KEYS = ["today", "yesterday", "7d", "14d", "30d", "90d", "mtd", "lastmonth"] as const;

export const RESULT_TYPES = [
  { key: "all", label: "All conversions" },
  { key: "leads", label: "Leads" },
  { key: "purchases", label: "Purchases" },
  { key: "messages", label: "Conversations" },
] as const;
export type ResultType = (typeof RESULT_TYPES)[number]["key"];

// How each overview widget is drawn. Picked per person, per client default or
// for the whole workspace (same priority as the rest of the layout).
export const WIDGET_STYLES = {
  kpi: { label: "KPI cards", choices: [["classic", "Classic"], ["ring", "Ring"], ["trend", "Big trend"], ["compare", "Compare"]] },
  chart: { label: "Performance chart", choices: [["platform", "By platform"], ["lines", "Lines"], ["area", "Glow area"], ["bars", "Daily bars"]] },
  insights: { label: "Highlights", choices: [["cards", "Cards"], ["feed", "Feed"], ["chips", "Chips"]] },
  pacing: { label: "Budget pacing", choices: [["bars", "Bars"], ["rings", "Rings"], ["heat", "Heat tiles"]] },
  clients: { label: "Clients (overview)", choices: [["cards", "Cards"], ["table", "Table"]] },
} as const;
export type WidgetKey = keyof typeof WIDGET_STYLES;
export type Widgets = { [K in WidgetKey]: (typeof WIDGET_STYLES)[K]["choices"][number][0] };
export const WIDGET_KEYS = Object.keys(WIDGET_STYLES) as WidgetKey[];
export const DEFAULT_WIDGETS: Widgets = { kpi: "classic", chart: "platform", insights: "cards", pacing: "bars", clients: "cards" };

export function sanitizeWidgets(raw: unknown): Widgets {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_WIDGETS } as Record<WidgetKey, string>;
  for (const k of WIDGET_KEYS) if ((WIDGET_STYLES[k].choices as readonly (readonly [string, string])[]).some(([c]) => c === r[k])) out[k] = r[k] as string;
  return out as Widgets;
}

export type Layout = {
  order: SectionKey[];
  team: SectionKey[]; // visible to owner/admin
  clients: SectionKey[]; // visible to client logins
  headline: MetricKey[]; // exactly 4
  range: (typeof RANGE_KEYS)[number];
  chart: ChartMode;
  widgets: Widgets;
};

export const DEFAULT_LAYOUT: Layout = {
  order: SECTIONS.map((s) => s.key),
  team: SECTIONS.map((s) => s.key),
  clients: ["attention", "today", "headline", "metrics", "insights", "pacing", "chart", "daily", "sources", "funnel", "campaigns"],
  headline: ["spend", "results", "cpr", "roas"],
  range: "30d",
  chart: "spend",
  widgets: DEFAULT_WIDGETS,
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
  // Sections missing from a saved order (added after it was saved) are slotted
  // in after the section that precedes them by default, not dumped at the end.
  const fullOrder = [...new Set(order)];
  DEFAULT_LAYOUT.order.forEach((k, i) => {
    if (fullOrder.includes(k)) return;
    const before = DEFAULT_LAYOUT.order.slice(0, i).reverse().find((x) => fullOrder.includes(x));
    fullOrder.splice(before ? fullOrder.indexOf(before) + 1 : 0, 0, k);
  });
  const headline = (Array.isArray(r.headline) ? r.headline.filter((x) => isIn(METRIC_KEYS, x)) : []) as MetricKey[];
  const uniqueHeadline = [...new Set(headline)];
  for (const k of DEFAULT_LAYOUT.headline) if (uniqueHeadline.length < 4 && !uniqueHeadline.includes(k)) uniqueHeadline.push(k);
  const added = fullOrder.filter((k) => !order.includes(k)); // sections introduced after this layout was saved
  const withNew = (list: SectionKey[] | null, fallback: SectionKey[]) => (list ? [...new Set([...list, ...added])] : fallback);
  return {
    order: fullOrder,
    team: withNew(keys(r.team), DEFAULT_LAYOUT.team),
    clients: withNew(keys(r.clients), DEFAULT_LAYOUT.clients),
    headline: uniqueHeadline.slice(0, 4),
    range: isIn(RANGE_SET, r.range) ? (r.range as Layout["range"]) : DEFAULT_LAYOUT.range,
    chart: isIn(CHART_KEYS, r.chart) ? (r.chart as ChartMode) : DEFAULT_LAYOUT.chart,
    widgets: sanitizeWidgets(r.widgets),
  };
}

// One-click starting points offered in every Customize tab.
const ALL = SECTIONS.map((s) => s.key) as SectionKey[];
const orderFrom = (first: SectionKey[]) => [...first, ...ALL.filter((k) => !first.includes(k))];

// Presets set sections and numbers; they keep whatever widget styles are picked.
export const PRESETS: { key: string; label: string; hint: string; layout: Omit<PersonalLayout, "widgets"> }[] = [
  {
    key: "standard",
    label: "Standard",
    hint: "Everything, in the default order",
    layout: { order: ALL, hidden: [], headline: ["spend", "results", "cpr", "roas"], range: "30d", chart: "spend" },
  },
  {
    key: "ecommerce",
    label: "E-commerce",
    hint: "Revenue, ROAS and purchases first",
    layout: { order: orderFrom(["headline", "insights", "chart", "sources", "campaigns"]), hidden: [], headline: ["spend", "revenue", "roas", "purchases"], range: "30d", chart: "roas" },
  },
  {
    key: "leads",
    label: "Lead generation",
    hint: "Leads, cost per lead and the funnel",
    layout: { order: orderFrom(["headline", "insights", "chart", "funnel", "sources"]), hidden: [], headline: ["spend", "leads", "cpr", "ctr"], range: "30d", chart: "cpr" },
  },
  {
    key: "messaging",
    label: "Messaging",
    hint: "Conversations and cost per conversation",
    layout: { order: orderFrom(["headline", "insights", "chart", "sources"]), hidden: [], headline: ["spend", "messages", "cpr", "cpc"], range: "30d", chart: "results" },
  },
  {
    key: "executive",
    label: "Executive summary",
    hint: "Just the headline, highlights and chart",
    layout: { order: orderFrom(["headline", "insights", "chart"]), hidden: ["metrics", "daily", "sources", "funnel", "clients", "campaigns"], headline: ["spend", "results", "cpr", "roas"], range: "mtd", chart: "spend" },
  },
  {
    key: "analyst",
    label: "Analyst",
    hint: "Every metric and the tables up top",
    layout: { order: orderFrom(["headline", "metrics", "campaigns", "clients", "chart"]), hidden: [], headline: ["spend", "cpr", "ctr", "cpm"], range: "30d", chart: "ctr" },
  },
];

// A person's own view. Sections they hide are on top of what the workspace
// allows for their role — a client can't re-enable something the agency hid.
export type PersonalLayout = {
  order: SectionKey[];
  hidden: SectionKey[];
  headline: MetricKey[];
  range: Layout["range"];
  chart: ChartMode;
  widgets: Widgets;
};

export function sanitizePersonal(raw: unknown): PersonalLayout | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Record<keyof PersonalLayout, unknown>>;
  const base = sanitizeLayout({ order: r.order, headline: r.headline, range: r.range, chart: r.chart, widgets: r.widgets });
  const hidden = (Array.isArray(r.hidden) ? r.hidden.filter((x) => isIn(SECTION_KEYS, x)) : []) as SectionKey[];
  return { order: base.order, hidden: [...new Set(hidden)], headline: base.headline, range: base.range, chart: base.chart, widgets: base.widgets };
}

export type View = {
  sections: SectionKey[]; // what this person sees, in order
  allowed: SectionKey[]; // what they may switch on (clients: only what the agency allows)
  headline: MetricKey[];
  range: Layout["range"];
  chart: ChartMode;
  widgets: Widgets;
  personal: boolean; // true when they've saved their own layout
  draft: PersonalLayout; // starting point for their "My view" editor
};

// Effective dashboard for one person. Without a personal layout they get the
// client's default (on a client page) or the workspace default for their role. With one, team members can show anything;
// client logins stay limited to the sections the agency allows for clients.
export function resolveView(workspace: unknown, personal: unknown, role: "owner" | "admin" | "client", clientDefault?: unknown): View {
  const ws = sanitizeLayout(workspace);
  const me = sanitizePersonal(personal);
  const forClient = sanitizePersonal(clientDefault);
  const defaults = new Set(role === "client" ? ws.clients : ws.team);
  const allowed = role === "client" ? defaults : new Set<SectionKey>(ws.order);
  // Priority: the person's own view → this client's default → workspace default.
  const draft: PersonalLayout = me ?? forClient ?? {
    order: ws.order,
    hidden: ws.order.filter((k) => !defaults.has(k)),
    headline: ws.headline,
    range: ws.range,
    chart: ws.chart,
    widgets: ws.widgets,
  };
  const hidden = new Set(draft.hidden);
  return {
    sections: draft.order.filter((k) => allowed.has(k) && !hidden.has(k)),
    allowed: ws.order.filter((k) => allowed.has(k)),
    headline: draft.headline,
    range: draft.range,
    chart: draft.chart,
    widgets: draft.widgets,
    personal: Boolean(me),
    draft,
  };
}
