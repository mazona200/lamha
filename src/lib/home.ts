import "server-only";
import { and, eq, gt, lte, max } from "drizzle-orm";
import { briefing } from "./briefing";
import { addDays, todayISO } from "./config";
import { adAccounts, clients, connections, dailyStats, getDb } from "./db";
import type { Source } from "./db/schema";
import type { T } from "./i18n";
import { mixerData } from "./mixer";
import { byClient, daily, dailyBySource, metricCols, statsWhere } from "./queries";
import { SOURCE_ORDER } from "./sources";

// Everything on the home dashboard. Same daily stats and "results" definition
// as the reports. Periods end today or, when nothing was spent in the last 30
// days, on the last day with spend (`current` is false and the page says so).
export type HomeData = {
  to: string;
  current: boolean;
  days: [date: string, spend: number, results: number][]; // eight calendar months
  bySource: [date: string, source: Source, spend: number][]; // last 90 days
  rows: { id: number | null; name: string; slug: string | null; sources: Source[]; spend: number; results: number; before: number }[]; // last 30 days
  plan: { id: number; name: string; month: number; budget: number; model: { spend30: number; results30: number; b: number } | null }[];
  platforms: { id: Source; ok: boolean }[];
  brief: { title: string; items: { key: string; title: string; body: string; href?: string; cta?: string }[] };
};

export async function homeData(o: { orgId: number; timeZone: string; currency: string }, t: T): Promise<HomeData | null> {
  const { orgId, timeZone } = o;
  const f = { orgId };
  const today = todayISO(timeZone);
  const [last] = await getDb()
    .select({ date: max(dailyStats.date) })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(and(eq(adAccounts.orgId, orgId), gt(dailyStats.spendBase, 0), lte(dailyStats.date, today)));
  if (!last?.date) return null;
  const current = last.date > addDays(today, -30);
  const to = current ? today : last.date;
  const [y, m] = to.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 8, 1)).toISOString().slice(0, 10);
  const from = addDays(to, -29);

  const [days, sources, rows, month, list, mix, conns, brief] = await Promise.all([
    daily(start, to, f),
    dailyBySource(addDays(to, -89), to, f),
    byClient({ key: "30d", label: "", from, to, prevFrom: addDays(from, -30), prevTo: addDays(from, -1), days: 30 }, f),
    getDb()
      .select({ id: adAccounts.clientId, spend: metricCols.spend })
      .from(dailyStats)
      .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
      .leftJoin(clients, eq(clients.id, adAccounts.clientId))
      .where(statsWhere(`${today.slice(0, 8)}01`, today, f))
      .groupBy(adAccounts.clientId),
    getDb().select({ id: clients.id, name: clients.name, budget: clients.monthlyBudget }).from(clients).where(eq(clients.orgId, orgId)).orderBy(clients.name),
    mixerData(orgId, timeZone, t),
    getDb().select({ platform: connections.platform, status: connections.status }).from(connections).where(eq(connections.orgId, orgId)),
    briefing({ ...o, isClient: false }, t),
  ]);

  return {
    to,
    current,
    days: days.map((d) => [d.date, d.spend, d.conversions]),
    bySource: sources.map((r) => [r.date, r.source, r.spend]),
    rows: rows.map((r) => ({ id: r.clientId, name: r.clientId == null ? t("No client yet") : r.name, slug: r.slug, sources: r.sources, spend: r.spend, results: r.conversions, before: r.prevConversions })),
    plan: list.map((c) => ({ id: c.id, name: c.name, month: month.find((x) => x.id === c.id)?.spend ?? 0, budget: c.budget ?? 0, model: mix.find((x) => x.id === c.id)?.model ?? null })),
    platforms: SOURCE_ORDER.filter((s) => conns.some((c) => c.platform === s) || sources.some((r) => r.source === s)).map((s) => ({ id: s, ok: !conns.some((c) => c.platform === s && c.status !== "connected") })),
    // Without the closing card.
    brief: { title: brief.cards[0]?.title ?? "", items: brief.cards.slice(0, -1).slice(0, 5).map((c) => ({ key: c.key, title: c.title, body: c.body, href: c.cta?.href, cta: c.cta?.label })) },
  };
}
