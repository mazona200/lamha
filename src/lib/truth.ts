import "server-only";
import { and, between, eq, inArray, sql } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { adAccounts, dailyStats, getDb, PLATFORMS, storeDaily, stores } from "./db";
import type { Range } from "./queries";

// True ROAS: what the ad platforms say they sold, against what the client's
// online store actually kept after cancellations and returns.
export type Truth = {
  spend: number; // all ad spend for the client (ad platforms + manual, not delivery apps)
  claimed: number; // revenue the ad platforms attribute to themselves
  orders: number;
  cancelled: number;
  revenue: number; // every store order placed (all channels, not only ads)
  lost: number; // cancelled + refunded/returned
};
export const NO_TRUTH: Truth = { spend: 0, claimed: 0, orders: 0, cancelled: 0, revenue: 0, lost: 0 };

export const kept = (t: Truth) => t.revenue - t.lost;
const div = (a: number, b: number) => (b > 0 ? a / b : NaN);
export const platformRoas = (t: Truth) => div(t.claimed, t.spend);
export const storeRoas = (t: Truth) => div(t.revenue, t.spend);
export const trueRoas = (t: Truth) => div(kept(t), t.spend);
export const lossRate = (t: Truth) => div(t.lost, t.revenue);
export const costPerKeptOrder = (t: Truth) => div(t.spend, t.orders - t.cancelled);
// How much more the platforms claim than the store kept (0.4 = 40% more).
export const overclaim = (t: Truth) => (kept(t) > 0 && t.claimed > 0 ? t.claimed / kept(t) - 1 : NaN);

// Recent cash-on-delivery orders may still be returned, so the newest days
// flatter the kept revenue.
export const UNSETTLED_DAYS = 14;

const sumF = (col: any) => sql<number>`coalesce(sum(${col}), 0)::float8`;

// Per client that has a store connected (or `clientIds`), for a date range.
export async function truthByClient(orgId: number, from: string, to: string, clientIds?: number[]): Promise<Map<number, Truth>> {
  const db = getDb();
  const storeConds = [eq(stores.orgId, orgId), between(storeDaily.date, from, to)];
  if (clientIds?.length) storeConds.push(inArray(stores.clientId, clientIds));
  const shop = await db
    .select({ clientId: stores.clientId, orders: sumF(storeDaily.orders), cancelled: sumF(storeDaily.cancelled), revenue: sumF(storeDaily.revenueBase), lost: sumF(storeDaily.lostBase) })
    .from(storeDaily)
    .innerJoin(stores, eq(stores.id, storeDaily.storeId))
    .where(and(...storeConds))
    .groupBy(stores.clientId);
  const withStores = clientIds?.length ? clientIds : (await db.selectDistinct({ id: stores.clientId }).from(stores).where(eq(stores.orgId, orgId))).map((r) => r.id);
  const out = new Map<number, Truth>(withStores.map((id) => [id, { ...NO_TRUTH }]));
  if (!withStores.length) return out;

  const ads = await db
    .select({
      clientId: adAccounts.clientId,
      spend: sumF(dailyStats.spendBase),
      // Only ad platforms claim sales; manual entries add spend.
      claimed: sql<number>`coalesce(sum(case when ${inArray(adAccounts.platform, [...PLATFORMS])} then ${dailyStats.revenueBase} else 0 end), 0)::float8`,
    })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(and(eq(adAccounts.orgId, orgId), between(dailyStats.date, from, to), inArray(adAccounts.clientId, withStores), inArray(adAccounts.platform, [...PLATFORMS, "manual"])))
    .groupBy(adAccounts.clientId);

  for (const r of ads) if (r.clientId != null && out.has(r.clientId)) Object.assign(out.get(r.clientId)!, { spend: r.spend, claimed: r.claimed });
  for (const r of shop) if (out.has(r.clientId)) Object.assign(out.get(r.clientId)!, { orders: r.orders, cancelled: r.cancelled, revenue: r.revenue, lost: r.lost });
  return out;
}

export function sumTruth(list: Iterable<Truth>): Truth {
  const s = { ...NO_TRUTH };
  for (const t of list) for (const k of Object.keys(s) as (keyof Truth)[]) s[k] += t[k];
  return s;
}

// Whether the range reaches into the days whose returns aren't in yet.
export function unsettled(range: Pick<Range, "to">, timeZone: string) {
  return range.to > addDays(todayISO(timeZone), -UNSETTLED_DAYS);
}
