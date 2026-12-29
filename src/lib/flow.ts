import "server-only";
import { and, eq, gt, lte, max, sql } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { adAccounts, clients, dailyStats, getDb } from "./db";
import type { T } from "./i18n";
import { allDays, campaigns, metricCols, statsWhere } from "./queries";
import { SOURCE_LABEL, SOURCE_ORDER } from "./sources";

// Money moving from ad platforms, through clients (or one client's campaigns),
// into results. Same daily stats and "results" definition as the reports.
export const FLOW_DAYS = 30;
const MAX_NODES = 7;
export const RESULT_KEYS = ["purchases", "leads", "messages", "other"] as const;

export type FlowNode = { id: string; name: string; href: string | null };
// [day, source, node, spend, results, purchases, leads, messages, other]
export type FlowCell = [number, number, number, number, number, number, number, number, number];
export type FlowData = { days: string[]; sources: string[]; nodes: FlowNode[]; cells: FlowCell[]; by: "client" | "campaign"; current: boolean };

// The last 30 days or, when nothing was spent in them, the 30 days up to the
// last day with spend (`current` is false and the page shows the dates).
export async function flowData(orgId: number, timeZone: string, t: T, clientId?: number): Promise<FlowData> {
  const today = todayISO(timeZone);
  const now = await flowUntil(today, today, orgId, t, clientId);
  if (now.nodes.length) return now;
  const [last] = await getDb()
    .select({ date: max(dailyStats.date) })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(and(eq(adAccounts.orgId, orgId), clientId == null ? undefined : eq(adAccounts.clientId, clientId), gt(dailyStats.spendBase, 0), lte(dailyStats.date, today)));
  return last?.date ? flowUntil(last.date, today, orgId, t, clientId) : now;
}

async function flowUntil(to: string, today: string, orgId: number, t: T, clientId?: number): Promise<FlowData> {
  const from = addDays(to, -(FLOW_DAYS - 1));
  const filter = { orgId, clientIds: clientId == null ? undefined : [clientId] };
  const byCampaign = clientId != null;
  const key = byCampaign
    ? sql<string>`${dailyStats.accountId} || ':' || ${dailyStats.campaignId}`
    : sql<string>`coalesce(${adAccounts.clientId}::text, '')`;
  const [rows, info, camps] = await Promise.all([
    getDb()
      .select({ date: dailyStats.date, source: adAccounts.platform, key, resultType: clients.resultType, ...metricCols })
      .from(dailyStats)
      .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
      .leftJoin(clients, eq(clients.id, adAccounts.clientId))
      .where(statsWhere(from, to, filter))
      .groupBy(dailyStats.date, adAccounts.platform, key, clients.resultType),
    byCampaign ? Promise.resolve([]) : getDb().select({ id: clients.id, name: clients.name, slug: clients.slug }).from(clients).where(eq(clients.orgId, orgId)),
    byCampaign ? campaigns(from, to, filter, MAX_NODES) : Promise.resolve([]),
  ]);

  const names = new Map<string, FlowNode>([
    ["", { id: "", name: t("No client yet"), href: "/app/team" }],
    ...info.map((c) => [String(c.id), { id: String(c.id), name: c.name, href: `/app/clients/${c.slug}` }] as const),
    ...camps.map((c) => [`${c.accountId}:${c.campaignId}`, { id: `${c.accountId}:${c.campaignId}`, name: c.campaignName, href: null }] as const),
  ]);
  const spend = new Map<string, number>();
  for (const r of rows) spend.set(r.key, (spend.get(r.key) ?? 0) + r.spend);
  const ranked = [...spend.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const shown = ranked.length > MAX_NODES ? ranked.slice(0, MAX_NODES - 1) : ranked;
  const nodes: FlowNode[] = shown.map((k) => names.get(k) ?? { id: k, name: t("Unknown"), href: null });
  if (ranked.length > shown.length) nodes.push({ id: "rest", name: t("{n} more", { n: ranked.length - shown.length }), href: byCampaign ? null : "/app/clients" });

  const days = allDays(from, to);
  const dayAt = new Map(days.map((d, i) => [d, i]));
  const present = SOURCE_ORDER.filter((s) => rows.some((r) => r.source === s && r.spend > 0));
  const cells = new Map<string, FlowCell>();
  for (const r of rows) {
    const d = dayAt.get(r.date);
    const s = present.indexOf(r.source);
    if (d == null || s < 0 || !ranked.includes(r.key)) continue;
    const at = shown.indexOf(r.key);
    const n = at < 0 ? nodes.length - 1 : at;
    // A client that counts one kind of result only shows that kind.
    const only = (k: string, v: number) => (!r.resultType || r.resultType === "all" || r.resultType === k ? v : 0);
    const p = only("purchases", r.purchases);
    const l = only("leads", r.leads);
    const m = only("messages", r.messages);
    const id = `${d}:${s}:${n}`;
    const c = cells.get(id) ?? [d, s, n, 0, 0, 0, 0, 0, 0];
    [r.spend, r.conversions, p, l, m, Math.max(0, r.conversions - p - l - m)].forEach((v, i) => (c[i + 3] += v));
    cells.set(id, c);
  }
  return { days, sources: present.map((s) => SOURCE_LABEL[s]), nodes, cells: [...cells.values()], by: byCampaign ? "campaign" : "client", current: to === today };
}
