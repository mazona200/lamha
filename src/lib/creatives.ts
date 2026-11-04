import "server-only";
import { and, between, desc, eq, inArray, sql } from "drizzle-orm";
import { addDays } from "./config";
import { adAccounts, adStats, ads, clients, getDb, type AdFormat } from "./db";
import {
  cpr,
  ctr,
  evaluateFatigue,
  FATIGUE_RULE,
  groupBy,
  isWinner,
  metricFor,
  roas,
  sumAgg,
  tagsOf,
  UNTAGGED,
  winningGroup,
  type Agg,
  type Fatigue,
  type Group,
  type Metric,
  type Pattern,
} from "./creativeLogic";
import type { Filter, Range } from "./queries";

// "Results" follow each client's chosen definition, like everywhere else.
const resultsOf = (c: typeof adStats) =>
  sql<number>`coalesce(sum(case ${clients.resultType} when 'leads' then ${c.leads} when 'purchases' then ${c.purchases} when 'messages' then ${c.messages} else ${c.conversions} end), 0)::float8`;
const sumF = (col: any) => sql<number>`coalesce(sum(${col}), 0)::float8`;

export type CreativeAd = Agg & {
  key: string; // accountId|adId
  accountId: string;
  adId: string;
  name: string;
  campaignName: string | null;
  clientId: number | null;
  clientName: string;
  clientSlug: string | null;
  format: AdFormat;
  thumbnailUrl: string | null;
  status: string | null;
  tags: string[];
  ctr: number;
  cpr: number;
  roas: number;
  winner: boolean;
  fatigue: Fatigue | null;
  // Daily link CTR across the range, for the sparkline (NaN = no delivery that day).
  trend: number[];
};

export type ClientPatterns = {
  clientId: number | null;
  clientName: string;
  clientSlug: string | null;
  metric: Metric;
  total: Agg & { ads: number };
  formats: Group[];
  tags: Group[];
  bestFormat: Pattern | null;
  bestTag: Pattern | null;
};

const MAX_ADS = 120;

// Every ad with delivery in the range, biggest spend first, with its fatigue
// verdict and whether it is a clear winner for its client.
export async function creativeAds(range: Range, f: Filter, today: string): Promise<CreativeAd[]> {
  const db = getDb();
  const conds = [eq(adAccounts.orgId, f.orgId), between(adStats.date, range.from, range.to)];
  if (f.clientIds?.length) conds.push(inArray(adAccounts.clientId, f.clientIds));
  const rows = await db
    .select({
      accountId: adStats.accountId,
      adId: adStats.adId,
      name: sql<string>`coalesce(max(${ads.name}), ${adStats.adId})`,
      campaignName: sql<string | null>`max(${ads.campaignName})`,
      format: sql<AdFormat>`coalesce(max(${ads.format}), 'unknown')`,
      thumbnailUrl: sql<string | null>`max(${ads.thumbnailUrl})`,
      status: sql<string | null>`max(${ads.status})`,
      clientId: adAccounts.clientId,
      clientName: sql<string | null>`max(${clients.name})`,
      clientSlug: sql<string | null>`max(${clients.slug})`,
      spend: sumF(adStats.spendBase),
      impressions: sumF(adStats.impressions),
      clicks: sumF(adStats.clicks),
      results: resultsOf(adStats),
      revenue: sumF(adStats.revenueBase),
    })
    .from(adStats)
    .innerJoin(adAccounts, eq(adAccounts.id, adStats.accountId))
    .leftJoin(ads, and(eq(ads.accountId, adStats.accountId), eq(ads.adId, adStats.adId)))
    .leftJoin(clients, eq(clients.id, adAccounts.clientId))
    .where(and(...conds))
    .groupBy(adStats.accountId, adStats.adId, adAccounts.clientId)
    .having(sql`sum(${adStats.spendBase}) > 0 or sum(${adStats.impressions}) > 0`)
    .orderBy(desc(sumF(adStats.spendBase)))
    .limit(MAX_ADS * 4);
  if (!rows.length) return [];

  // Per-client totals decide who counts as a winner, so they use every ad, not just the page shown.
  const byClient = new Map<number | null, Agg>();
  for (const r of rows) byClient.set(r.clientId, sumAgg([byClient.get(r.clientId) ?? { spend: 0, impressions: 0, clicks: 0, results: 0, revenue: 0 }, r]));

  const keep = rows.slice(0, MAX_ADS);
  const [trend, fatigue] = await Promise.all([
    dailyCtr(f.orgId, keep.map((r) => r.adId), range),
    fatigueWindows(f.orgId, today, f.clientIds).then((list) => new Map(list.map((x) => [x.key, x.fatigue]))),
  ]);
  return keep.map((r): CreativeAd => {
    const key = `${r.accountId}|${r.adId}`;
    const total = byClient.get(r.clientId)!;
    const agg: Agg = { spend: r.spend, impressions: r.impressions, clicks: r.clicks, results: r.results, revenue: r.revenue };
    const days = trend.get(key);
    return {
      key,
      accountId: r.accountId,
      adId: r.adId,
      name: r.name,
      campaignName: r.campaignName,
      clientId: r.clientId,
      clientName: r.clientName ?? "Unassigned accounts",
      clientSlug: r.clientSlug,
      format: r.format,
      thumbnailUrl: r.thumbnailUrl,
      status: r.status,
      tags: tagsOf(r.name),
      ...agg,
      ctr: ctr(agg),
      cpr: cpr(agg),
      roas: roas(agg),
      winner: isWinner(agg, total, metricFor(total)),
      fatigue: fatigue.get(key) ?? null,
      trend: days ?? [],
    };
  });
}

async function dailyCtr(orgId: number, adIds: string[], range: Range) {
  const out = new Map<string, number[]>();
  if (!adIds.length) return out;
  const rows = await getDb()
    .select({ accountId: adStats.accountId, adId: adStats.adId, date: adStats.date, impressions: adStats.impressions, clicks: adStats.clicks })
    .from(adStats)
    .innerJoin(adAccounts, eq(adAccounts.id, adStats.accountId))
    .where(and(eq(adAccounts.orgId, orgId), inArray(adStats.adId, adIds), between(adStats.date, range.from, range.to)));
  const day = (d: string) => Math.round((Date.parse(d) - Date.parse(range.from)) / 86_400_000);
  for (const r of rows) {
    const key = `${r.accountId}|${r.adId}`;
    const list = out.get(key) ?? new Array(range.days).fill(NaN);
    const i = day(String(r.date));
    if (r.impressions > 0 && i >= 0 && i < list.length) list[i] = r.clicks / r.impressions;
    out.set(key, list);
  }
  return out;
}

// What wins, per client: by format (from Meta) and by tag (from the ad name).
export function patternsByClient(list: CreativeAd[]): ClientPatterns[] {
  const groups = new Map<number | null, CreativeAd[]>();
  for (const a of list) groups.set(a.clientId, [...(groups.get(a.clientId) ?? []), a]);
  return [...groups.values()]
    .map((ads): ClientPatterns => {
      const total = sumAgg(ads);
      const metric = metricFor(total);
      const formats = groupBy(ads, (a) => [a.format]);
      const tags = groupBy(ads, (a) => (a.tags.length ? a.tags : [UNTAGGED]));
      const pick = (dimension: Pattern["dimension"], gs: Group[], skip: string[]): Pattern | null => {
        const w = winningGroup(gs, total, metric, skip);
        return w ? { dimension, group: w.group, metric, edge: w.edge } : null;
      };
      return {
        clientId: ads[0].clientId,
        clientName: ads[0].clientName,
        clientSlug: ads[0].clientSlug,
        metric,
        total: { ...total, ads: ads.length },
        formats,
        tags,
        bestFormat: pick("format", formats, ["unknown"]),
        bestTag: pick("tag", tags, [UNTAGGED]),
      };
    })
    .sort((a, b) => b.total.spend - a.total.spend);
}

// ---------- fatigue across the workspace ----------

export type FatigueRow = {
  key: string;
  adId: string;
  name: string;
  clientId: number | null;
  clientName: string | null;
  clientSlug: string | null;
  recentSpend: number; // reporting currency, last seven complete days
  firstResults: number;
  firstSpend: number;
  recentResults: number;
  fatigue: Fatigue;
};

// Each ad's first seven days of delivery against its last seven complete days,
// worked out in SQL so a page never has to move every daily row. Only ads that
// spent in the last week are returned.
export async function fatigueWindows(orgId: number, today: string, clientIds?: number[]): Promise<FatigueRow[]> {
  const W = FATIGUE_RULE.window;
  // Inlined: Postgres can't tell what `date + $1` means for an untyped parameter.
  const span = sql.raw(String(W - 1));
  const recentFrom = addDays(today, -W);
  const recentTo = addDays(today, -1);
  const clientCond = clientIds?.length ? sql`and a.client_id in (${sql.join(clientIds.map((id) => sql`${id}`), sql`, `)})` : sql``;
  const res = await getDb().execute(sql`
    with span as (
      select s.account_id, s.ad_id, min(s.date) as first_date,
             min(min(s.date)) over (partition by s.account_id) as data_start
      from ad_stats s join ad_accounts a on a.id = s.account_id
      where a.org_id = ${orgId} ${clientCond} and s.impressions > 0
      group by s.account_id, s.ad_id
    )
    select sp.account_id, sp.ad_id, sp.first_date::text as first_date, (sp.first_date <= sp.data_start + 1) as approx_start,
           max(ad.name) as name, max(a.client_id) as client_id, max(c.name) as client_name, max(c.slug) as client_slug,
           coalesce(sum(case when s.date between sp.first_date and sp.first_date + ${span} then s.impressions end), 0)::float8 as f_imp,
           coalesce(sum(case when s.date between sp.first_date and sp.first_date + ${span} then s.clicks end), 0)::float8 as f_clk,
           coalesce(sum(case when s.date between sp.first_date and sp.first_date + ${span} then s.spend_base end), 0)::float8 as f_spend,
           coalesce(sum(case when s.date between sp.first_date and sp.first_date + ${span} then ${resultCase()} end), 0)::float8 as f_res,
           coalesce(sum(case when s.date between ${recentFrom}::date and ${recentTo}::date then s.impressions end), 0)::float8 as r_imp,
           coalesce(sum(case when s.date between ${recentFrom}::date and ${recentTo}::date then s.clicks end), 0)::float8 as r_clk,
           coalesce(sum(case when s.date between ${recentFrom}::date and ${recentTo}::date then s.spend_base end), 0)::float8 as r_spend,
           coalesce(sum(case when s.date between ${recentFrom}::date and ${recentTo}::date then ${resultCase()} end), 0)::float8 as r_res
    from span sp
    join ad_stats s on s.account_id = sp.account_id and s.ad_id = sp.ad_id
    join ad_accounts a on a.id = sp.account_id
    left join clients c on c.id = a.client_id
    left join ads ad on ad.account_id = sp.account_id and ad.ad_id = sp.ad_id
    group by sp.account_id, sp.ad_id, sp.first_date, sp.data_start
    having coalesce(sum(case when s.date between ${recentFrom}::date and ${recentTo}::date then s.spend_base end), 0) > 0
  `);
  const rows = (res as unknown as { rows?: any[] }).rows ?? (res as unknown as any[]);
  return rows.map((r): FatigueRow => {
    const first = { impressions: r.f_imp, clicks: r.f_clk, spend: r.f_spend, results: r.f_res };
    const recent = { impressions: r.r_imp, clicks: r.r_clk, spend: r.r_spend, results: r.r_res };
    return {
      key: `${r.account_id}|${r.ad_id}`,
      adId: r.ad_id,
      name: r.name ?? r.ad_id,
      clientId: r.client_id,
      clientName: r.client_name,
      clientSlug: r.client_slug,
      recentSpend: r.r_spend,
      firstResults: r.f_res,
      firstSpend: r.f_spend,
      recentResults: r.r_res,
      fatigue: evaluateFatigue({ first, recent, firstDate: r.first_date, approxStart: Boolean(r.approx_start), today }),
    };
  });
}

const resultCase = () => sql`case c.result_type when 'leads' then s.leads when 'purchases' then s.purchases when 'messages' then s.messages else s.conversions end`;
