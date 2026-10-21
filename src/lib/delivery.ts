import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { adAccounts, clients, dailyStats, getDb, MARKETPLACES, PLATFORMS, type Marketplace, type Source } from "./db";
import { allDays, statsWhere, type Filter, type Range } from "./queries";

// The delivery apps' own numbers: "orders" are stored as purchases.
const sumF = (col: any) => sql<number>`coalesce(sum(${col}), 0)::float8`;
const cols = {
  spend: sumF(dailyStats.spendBase),
  revenue: sumF(dailyStats.revenueBase),
  orders: sumF(dailyStats.purchases),
  impressions: sumF(dailyStats.impressions),
  clicks: sumF(dailyStats.clicks),
};
export type DeliveryTotals = { [K in keyof typeof cols]: number };
export const NO_TOTALS: DeliveryTotals = { spend: 0, revenue: 0, orders: 0, impressions: 0, clicks: 0 };

const join = <Q extends { from: Function }>(q: Q): any =>
  (q as any).from(dailyStats).innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId)).leftJoin(clients, eq(clients.id, adAccounts.clientId));

// Only the delivery apps, narrowed to the ones picked in the filter bar.
export function deliveryFilter(f: Filter): Filter {
  const picked = f.sources?.filter((s): s is Marketplace => (MARKETPLACES as readonly string[]).includes(s));
  return { ...f, sources: picked?.length ? picked : [...MARKETPLACES] };
}

// Every connected ad platform (not delivery apps, not manual entries): the
// "outside" advertising whose effect on delivery orders we look for.
export function adsFilter(f: Filter): Filter {
  return { ...f, sources: [...PLATFORMS] };
}

export type DeliveryData = {
  total: DeliveryTotals;
  prev: DeliveryTotals;
  platforms: { source: Marketplace; cur: DeliveryTotals; prev: DeliveryTotals }[];
  days: string[];
  daily: { orders: number[]; spend: number[]; revenue: number[] };
  otherSpend: number[];
  otherSources: Source[];
  clients: { clientId: number | null; name: string; slug: string | null; source: Marketplace; totals: DeliveryTotals }[];
  campaigns: { campaignName: string; source: Marketplace; clientName: string | null; totals: DeliveryTotals }[];
  hasAny: boolean;
};

export async function deliveryData(range: Range, base: Filter): Promise<DeliveryData> {
  const db = getDb();
  const f = deliveryFilter(base);
  const [byPlatformCur, byPlatformPrev, daily, otherDaily, otherSources, byClient, camps, any] = await Promise.all([
    join(db.select({ source: adAccounts.platform, ...cols })).where(statsWhere(range.from, range.to, f)).groupBy(adAccounts.platform),
    join(db.select({ source: adAccounts.platform, ...cols })).where(statsWhere(range.prevFrom, range.prevTo, f)).groupBy(adAccounts.platform),
    join(db.select({ date: dailyStats.date, ...cols })).where(statsWhere(range.from, range.to, f)).groupBy(dailyStats.date),
    join(db.select({ date: dailyStats.date, spend: cols.spend })).where(statsWhere(range.from, range.to, adsFilter(base))).groupBy(dailyStats.date),
    join(db.selectDistinct({ source: adAccounts.platform })).where(statsWhere(range.from, range.to, adsFilter(base))),
    join(db.select({ clientId: adAccounts.clientId, name: clients.name, slug: clients.slug, source: adAccounts.platform, ...cols }))
      .where(statsWhere(range.from, range.to, f))
      .groupBy(adAccounts.clientId, clients.name, clients.slug, adAccounts.platform)
      .orderBy(desc(cols.spend)),
    join(db.select({ campaignName: sql<string>`max(${dailyStats.campaignName})`, source: adAccounts.platform, clientName: clients.name, ...cols }))
      .where(statsWhere(range.from, range.to, f))
      .groupBy(dailyStats.accountId, dailyStats.campaignId, adAccounts.platform, clients.name)
      .orderBy(desc(cols.spend))
      .limit(15),
    db.select({ n: sql<number>`count(*)::int` }).from(adAccounts).where(eq(adAccounts.orgId, base.orgId)),
  ]);

  const pick = (rows: any[], s: string): DeliveryTotals => {
    const r = rows.find((x) => x.source === s);
    return r ? { spend: r.spend, revenue: r.revenue, orders: r.orders, impressions: r.impressions, clicks: r.clicks } : NO_TOTALS;
  };
  const sum = (list: DeliveryTotals[]): DeliveryTotals =>
    list.reduce((a, b) => ({ spend: a.spend + b.spend, revenue: a.revenue + b.revenue, orders: a.orders + b.orders, impressions: a.impressions + b.impressions, clicks: a.clicks + b.clicks }), NO_TOTALS);

  const platforms = f.sources!.map((s) => ({ source: s as Marketplace, cur: pick(byPlatformCur, s), prev: pick(byPlatformPrev, s) }));
  const days = allDays(range.from, range.to);
  const dayIdx = new Map(days.map((d, i) => [d, i]));
  const series = () => new Array<number>(days.length).fill(0);
  const out = { orders: series(), spend: series(), revenue: series() };
  for (const r of daily as any[]) {
    const i = dayIdx.get(String(r.date));
    if (i !== undefined) (out.orders[i] = r.orders), (out.spend[i] = r.spend), (out.revenue[i] = r.revenue);
  }
  const other = series();
  for (const r of otherDaily as any[]) {
    const i = dayIdx.get(String(r.date));
    if (i !== undefined) other[i] = r.spend;
  }

  return {
    total: sum(platforms.map((p) => p.cur)),
    prev: sum(platforms.map((p) => p.prev)),
    platforms,
    days,
    daily: out,
    otherSpend: other,
    otherSources: (otherSources as any[]).map((r) => r.source),
    clients: (byClient as any[]).map((r) => ({ clientId: r.clientId, name: r.name ?? "Unassigned accounts", slug: r.slug, source: r.source, totals: { spend: r.spend, revenue: r.revenue, orders: r.orders, impressions: r.impressions, clicks: r.clicks } })),
    campaigns: (camps as any[]).map((r) => ({ campaignName: r.campaignName, source: r.source, clientName: r.clientName, totals: { spend: r.spend, revenue: r.revenue, orders: r.orders, impressions: r.impressions, clicks: r.clicks } })),
    hasAny: (any[0]?.n ?? 0) > 0,
  };
}

// ---------- the halo: does ad spend elsewhere move delivery orders? ----------

export type Halo = {
  lag: 0 | 1 | 2; // days between the spend and the orders
  r: number; // Pearson correlation
  n: number; // days compared
  highAvg: number; // avg daily orders on the top third of spend days
  lowAvg: number; // ... and on the bottom third
  upliftPct: number | null;
};

const MIN_DAYS = 14;

// Looks for the strongest link between ads spend on other platforms and the
// delivery apps' orders, same day or up to two days later. Only days inside the
// span where delivery data exists are used, so missing imports don't read as
// zero-order days. A correlation is a lead, not proof, and the UI says so.
export function haloOf(orders: number[], otherSpend: number[]): Halo | null {
  const active = orders.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
  if (active.length < MIN_DAYS) return null;
  const first = active[0];
  const last = active[active.length - 1];
  let best: Halo | null = null;
  for (const lag of [0, 1, 2] as const) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = first; i + lag <= last; i++) {
      xs.push(otherSpend[i]);
      ys.push(orders[i + lag]);
    }
    if (xs.length < MIN_DAYS || xs.filter((v) => v > 0).length < MIN_DAYS / 2) continue;
    const r = pearson(xs, ys);
    if (Number.isFinite(r) && (!best || Math.abs(r) > Math.abs(best.r))) {
      const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
      const third = Math.max(3, Math.floor(xs.length / 3));
      const avg = (idx: number[]) => idx.reduce((s, i) => s + ys[i], 0) / idx.length;
      const lowAvg = avg(order.slice(0, third));
      const highAvg = avg(order.slice(-third));
      best = { lag, r, n: xs.length, highAvg, lowAvg, upliftPct: lowAvg > 0 ? (highAvg - lowAvg) / lowAvg : null };
    }
  }
  return best;
}

function pearson(x: number[], y: number[]) {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN;
}
