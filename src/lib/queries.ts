import "server-only";
import { and, between, desc, eq, sql, type SQL } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { adAccounts, clients, dailyStats, getDb, type Platform } from "./db";

export type Range = { key: string; label: string; from: string; to: string; prevFrom: string; prevTo: string };

const PRESETS: Record<string, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  mtd: "This month",
  lastmonth: "Last month",
};
export const RANGE_PRESETS = Object.entries(PRESETS).map(([key, label]) => ({ key, label }));

function days(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}

export function parseRange(sp: Record<string, string | string[] | undefined>): Range {
  const today = todayISO();
  const key = typeof sp.range === "string" ? sp.range : "30d";
  let from: string;
  let to = today;
  let label = PRESETS[key] ?? PRESETS["30d"];
  const iso = /^\d{4}-\d{2}-\d{2}$/;

  if (key === "custom" && typeof sp.from === "string" && typeof sp.to === "string" && iso.test(sp.from) && iso.test(sp.to) && sp.from <= sp.to) {
    from = sp.from;
    to = sp.to;
    label = `${from} → ${to}`;
  } else if (key === "7d") from = addDays(today, -6);
  else if (key === "90d") from = addDays(today, -89);
  else if (key === "mtd") from = `${today.slice(0, 8)}01`;
  else if (key === "lastmonth") {
    const firstThis = `${today.slice(0, 8)}01`;
    to = addDays(firstThis, -1);
    from = `${to.slice(0, 8)}01`;
  } else from = addDays(today, -29);

  const n = days(from, to);
  return { key: PRESETS[key] || key === "custom" ? key : "30d", label, from, to, prevTo: addDays(from, -1), prevFrom: addDays(from, -n) };
}

export type Filter = { clientId?: number; platform?: Platform };

function where(from: string, to: string, f: Filter): SQL {
  const conds = [between(dailyStats.date, from, to)];
  if (f.clientId != null) conds.push(eq(adAccounts.clientId, f.clientId));
  if (f.platform) conds.push(eq(adAccounts.platform, f.platform));
  return and(...conds)!;
}

const sumF = (col: any) => sql<number>`coalesce(sum(${col}), 0)::float8`;
const metricCols = {
  spend: sumF(dailyStats.spendBase),
  revenue: sumF(dailyStats.revenueBase),
  impressions: sumF(dailyStats.impressions),
  clicks: sumF(dailyStats.clicks),
  conversions: sumF(dailyStats.conversions),
  leads: sumF(dailyStats.leads),
  purchases: sumF(dailyStats.purchases),
  messages: sumF(dailyStats.messages),
};
export type Metrics = { [K in keyof typeof metricCols]: number };

export async function totals(from: string, to: string, f: Filter = {}): Promise<Metrics> {
  const [row] = await getDb()
    .select(metricCols)
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(from, to, f));
  return row;
}

export async function dailyByPlatform(from: string, to: string, f: Filter = {}) {
  return getDb()
    .select({ date: dailyStats.date, platform: adAccounts.platform, spend: metricCols.spend, conversions: metricCols.conversions })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(from, to, f))
    .groupBy(dailyStats.date, adAccounts.platform)
    .orderBy(dailyStats.date);
}

export async function byPlatform(from: string, to: string, f: Filter = {}) {
  return getDb()
    .select({ platform: adAccounts.platform, ...metricCols })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(from, to, f))
    .groupBy(adAccounts.platform)
    .orderBy(desc(metricCols.spend));
}

export async function byClient(range: Range) {
  const db = getDb();
  const cur = await db
    .select({ clientId: adAccounts.clientId, ...metricCols })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(range.from, range.to, {}))
    .groupBy(adAccounts.clientId);
  const prev = await db
    .select({ clientId: adAccounts.clientId, spend: metricCols.spend })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(range.prevFrom, range.prevTo, {}))
    .groupBy(adAccounts.clientId);
  const platforms = await db
    .selectDistinct({ clientId: adAccounts.clientId, platform: adAccounts.platform })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(range.from, range.to, {}));
  const all = await db.select().from(clients);
  const name = new Map(all.map((c) => [c.id, c]));
  const prevMap = new Map(prev.map((p) => [p.clientId, p.spend]));
  return cur
    .map((r) => ({
      ...r,
      name: r.clientId == null ? "Unassigned accounts" : name.get(r.clientId)?.name ?? "Unknown",
      slug: r.clientId == null ? null : name.get(r.clientId)?.slug ?? null,
      prevSpend: prevMap.get(r.clientId) ?? 0,
      platforms: platforms.filter((p) => p.clientId === r.clientId).map((p) => p.platform),
    }))
    .sort((a, b) => b.spend - a.spend);
}

export async function campaigns(from: string, to: string, f: Filter = {}, limit = 100) {
  return getDb()
    .select({
      accountId: dailyStats.accountId,
      campaignId: dailyStats.campaignId,
      campaignName: sql<string>`max(${dailyStats.campaignName})`,
      accountName: adAccounts.name,
      platform: adAccounts.platform,
      ...metricCols,
    })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(where(from, to, f))
    .groupBy(dailyStats.accountId, dailyStats.campaignId, adAccounts.name, adAccounts.platform)
    .orderBy(desc(metricCols.spend))
    .limit(limit);
}

export async function lastDataDate() {
  const [row] = await getDb().select({ d: sql<string | null>`max(${dailyStats.date})` }).from(dailyStats);
  return row?.d ?? null;
}
