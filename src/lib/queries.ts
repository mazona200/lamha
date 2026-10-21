import "server-only";
import { and, between, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { dateLocale, type Lang } from "./i18n";
import { adAccounts, clients, dailyStats, getDb, SOURCES, type Source } from "./db";

export type Range = { key: string; label: string; from: string; to: string; prevFrom: string; prevTo: string; days: number };

const PRESETS: Record<string, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "14d": "Last 14 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  mtd: "This month",
  lastmonth: "Last month",
};
export const RANGE_PRESETS = Object.entries(PRESETS).map(([key, label]) => ({ key, label }));

type SP = Record<string, string | string[] | undefined>;

// "?range=…&client=…" carried between the overview and Details pages so the
// filters stay the same.
export function keepQuery(sp: SP) {
  const q = new URLSearchParams();
  for (const k of ["range", "from", "to", "client", "source"]) if (typeof sp[k] === "string") q.set(k, sp[k] as string);
  const s = q.toString();
  return s ? `?${s}` : "";
}
const str = (v: SP[string]) => (typeof v === "string" ? v : undefined);

const dayName = (lang: Lang) => new Intl.DateTimeFormat(dateLocale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const shortDay = (lang: Lang) => new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtDay = (d: string, f: Intl.DateTimeFormat) => f.format(new Date(`${d}T00:00:00Z`));

function dayCount(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}

// `lang` only affects custom-range labels; preset labels are English keys for t().
export function parseRange(sp: SP, timeZone: string, defaultKey = "30d", lang: Lang = "en"): Range {
  const today = todayISO(timeZone);
  const key = str(sp.range) ?? defaultKey;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const from0 = str(sp.from);
  const to0 = str(sp.to);
  let from: string;
  let to = today;
  let label = PRESETS[key] ?? PRESETS["30d"];
  let k = PRESETS[key] ? key : "30d";

  if (key === "custom" && from0 && to0 && iso.test(from0) && iso.test(to0) && from0 <= to0) {
    from = from0;
    to = to0;
    k = "custom";
    label = from === to ? fmtDay(from, dayName(lang)) : `${fmtDay(from, shortDay(lang))} – ${fmtDay(to, shortDay(lang))}`;
  } else if (k === "today") from = today;
  else if (k === "yesterday") from = to = addDays(today, -1);
  else if (k === "7d") from = addDays(today, -6);
  else if (k === "14d") from = addDays(today, -13);
  else if (k === "90d") from = addDays(today, -89);
  else if (k === "mtd") from = `${today.slice(0, 8)}01`;
  else if (k === "lastmonth") {
    to = addDays(`${today.slice(0, 8)}01`, -1);
    from = `${to.slice(0, 8)}01`;
  } else from = addDays(today, -29);

  const days = dayCount(from, to);
  return { key: k, label, from, to, days, prevTo: addDays(from, -1), prevFrom: addDays(from, -days) };
}

export type Filter = { orgId: number; clientIds?: number[]; sources?: Source[] };

// ?client=3,5&source=meta,manual
export function parseFilter(sp: SP, orgId: number): Filter {
  const ids = (str(sp.client) ?? "")
    .split(",")
    .map(Number)
    .filter((x) => Number.isInteger(x) && x > 0);
  const sources = (str(sp.source) ?? "").split(",").filter((s): s is Source => (SOURCES as readonly string[]).includes(s));
  return { orgId, clientIds: ids.length ? ids : undefined, sources: sources.length ? sources : undefined };
}

function where(from: string, to: string, f: Filter): SQL {
  // orgId is always applied: it is what keeps one agency's data from another's.
  const conds = [eq(adAccounts.orgId, f.orgId), between(dailyStats.date, from, to)];
  if (f.clientIds?.length) conds.push(inArray(adAccounts.clientId, f.clientIds));
  if (f.sources?.length) conds.push(inArray(adAccounts.platform, f.sources));
  return and(...conds)!;
}

const sumF = (col: any) => sql<number>`coalesce(sum(${col}), 0)::float8`;
const metricCols = {
  spend: sumF(dailyStats.spendBase),
  revenue: sumF(dailyStats.revenueBase),
  impressions: sumF(dailyStats.impressions),
  clicks: sumF(dailyStats.clicks),
  // "Results" follow each client's chosen definition (all conversions by default).
  conversions: sql<number>`coalesce(sum(case ${clients.resultType} when 'leads' then ${dailyStats.leads} when 'purchases' then ${dailyStats.purchases} when 'messages' then ${dailyStats.messages} else ${dailyStats.conversions} end), 0)::float8`,
  leads: sumF(dailyStats.leads),
  purchases: sumF(dailyStats.purchases),
  messages: sumF(dailyStats.messages),
};
export type Metrics = { [K in keyof typeof metricCols]: number };
export const EMPTY_METRICS: Metrics = { spend: 0, revenue: 0, impressions: 0, clicks: 0, conversions: 0, leads: 0, purchases: 0, messages: 0 };

const base = () => getDb().select(metricCols).from(dailyStats).innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId));

export async function totals(from: string, to: string, f: Filter): Promise<Metrics> {
  const [row] = await base().where(where(from, to, f));
  return row ?? EMPTY_METRICS;
}

export async function daily(from: string, to: string, f: Filter) {
  return getDb()
    .select({ date: dailyStats.date, ...metricCols })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId))
    .where(where(from, to, f))
    .groupBy(dailyStats.date)
    .orderBy(dailyStats.date);
}

export async function dailyBySource(from: string, to: string, f: Filter) {
  return getDb()
    .select({ date: dailyStats.date, source: adAccounts.platform, spend: metricCols.spend, conversions: metricCols.conversions })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId))
    .where(where(from, to, f))
    .groupBy(dailyStats.date, adAccounts.platform);
}

export async function bySource(from: string, to: string, f: Filter) {
  return getDb()
    .select({ source: adAccounts.platform, ...metricCols })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId))
    .where(where(from, to, f))
    .groupBy(adAccounts.platform)
    .orderBy(desc(metricCols.spend));
}

export type ClientRow = Metrics & {
  clientId: number | null;
  name: string;
  slug: string | null;
  prevSpend: number;
  prevConversions: number;
  sources: Source[];
  trend: number[]; // daily spend across the range, for the sparkline
};

export async function byClient(range: Range, f: Filter): Promise<ClientRow[]> {
  const db = getDb();
  const join = (q: any) => q.from(dailyStats).innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId));
  const [cur, prev, srcs, trend, all] = await Promise.all([
    join(db.select({ clientId: adAccounts.clientId, ...metricCols })).where(where(range.from, range.to, f)).groupBy(adAccounts.clientId),
    join(db.select({ clientId: adAccounts.clientId, spend: metricCols.spend, conversions: metricCols.conversions }))
      .where(where(range.prevFrom, range.prevTo, f))
      .groupBy(adAccounts.clientId),
    join(db.selectDistinct({ clientId: adAccounts.clientId, source: adAccounts.platform })).where(where(range.from, range.to, f)),
    join(db.select({ clientId: adAccounts.clientId, date: dailyStats.date, spend: metricCols.spend }))
      .where(where(range.from, range.to, f))
      .groupBy(adAccounts.clientId, dailyStats.date),
    db.select().from(clients).where(eq(clients.orgId, f.orgId)),
  ]);
  const info = new Map(all.map((c) => [c.id, c]));
  const prevMap = new Map<number | null, { spend: number; conversions: number }>(prev.map((p: any) => [p.clientId, p]));
  const dayIndex = (d: string) => dayCount(range.from, d) - 1;
  return (cur as (Metrics & { clientId: number | null })[])
    .map((r) => {
      const t = new Array(range.days).fill(0);
      for (const x of trend as { clientId: number | null; date: string; spend: number }[]) if (x.clientId === r.clientId) t[dayIndex(x.date)] = x.spend;
      return {
        ...r,
        name: r.clientId == null ? "Unassigned accounts" : info.get(r.clientId)?.name ?? "Unknown",
        slug: r.clientId == null ? null : info.get(r.clientId)?.slug ?? null,
        prevSpend: prevMap.get(r.clientId)?.spend ?? 0,
        prevConversions: prevMap.get(r.clientId)?.conversions ?? 0,
        sources: SOURCES.filter((s) => (srcs as { clientId: number | null; source: Source }[]).some((x) => x.clientId === r.clientId && x.source === s)),
        trend: t,
      };
    })
    .sort((a, b) => b.spend - a.spend);
}

export async function campaigns(from: string, to: string, f: Filter, limit = 500) {
  return getDb()
    .select({
      accountId: dailyStats.accountId,
      campaignId: dailyStats.campaignId,
      campaignName: sql<string>`max(${dailyStats.campaignName})`,
      accountName: adAccounts.name,
      source: adAccounts.platform,
      clientId: adAccounts.clientId,
      ...metricCols,
    })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId))
    .where(where(from, to, f))
    .groupBy(dailyStats.accountId, dailyStats.campaignId, adAccounts.name, adAccounts.platform, adAccounts.clientId)
    .orderBy(desc(metricCols.spend))
    .limit(limit);
}

export function allDays(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// Shared with lib/delivery.ts, which slices the same daily stats differently.
export { where as statsWhere, metricCols };
