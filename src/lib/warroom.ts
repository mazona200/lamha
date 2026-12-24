import "server-only";
import { desc, eq } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { needsAttention, lastWeek } from "./attention";
import { eventsBetween } from "./events";
import { recentlyPausedClients } from "./controls";
import { clients, getDb, orgs, syncRuns } from "./db";
import { money } from "./format";
import type { T } from "./i18n";
import { pacing } from "./pacing";
import { byClient, daily, parseRange } from "./queries";

export type Status = "ok" | "warn" | "bad";

export type WarClient = {
  id: number;
  name: string;
  slug: string;
  status: Status;
  reasons: string[];
  spendToday: number;
  resultsToday: number;
  // Average daily spend over the last seven complete days.
  typicalSpend: number;
  cprWeek: number | null;
  cprGoal: number | null;
  trend: number[]; // daily spend, last 14 days
};

export type WarSnapshot = {
  generatedAt: string;
  dayFraction: number; // how much of today has passed in the workspace's timezone
  currency: string;
  lastSyncAt: string | null;
  health: "fresh" | "stale" | "failing";
  today: { spend: number; results: number; revenue: number };
  // Average of the same weekday over the previous four weeks, if there are enough of them.
  typical: { spend: number; results: number } | null;
  dayBudget: number | null;
  weekday: string;
  clients: WarClient[];
  alerts: { key: string; tone: "bad" | "warn"; client?: string; title: string; detail?: string }[];
  upcoming: { label: string; daysAway: number }[];
};

const FRESH_MS = 90 * 60_000;
const STALE_MS = 3 * 60 * 60_000;
// Before this much of the day has passed, "no spend yet" is normal.
const SILENCE_AFTER = 0.45;

function dayFractionNow(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value);
  return (h * 60 + m) / 1440;
}

const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

export async function warSnapshot(orgId: number, t: T, lang: "en" | "ar"): Promise<WarSnapshot> {
  const db = getDb();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  const tz = org.timezone;
  const today = todayISO(tz);
  const f = { orgId };
  const [pace, rowsToday, rowsWeek, rows14, history, list, [lastRun], pausedByUs] = await Promise.all([
    pacing(orgId, tz),
    byClient(parseRange({ range: "today" }, tz), f),
    byClient(lastWeek(tz), f),
    byClient(parseRange({ range: "14d" }, tz), f),
    daily(addDays(today, -28), today, f),
    db.select().from(clients).where(eq(clients.orgId, orgId)),
    db.select({ at: syncRuns.startedAt }).from(syncRuns).where(eq(syncRuns.orgId, orgId)).orderBy(desc(syncRuns.startedAt)).limit(1),
    recentlyPausedClients(orgId),
  ]);
  const alerts = await needsAttention({ orgId, timeZone: tz, currency: org.currency, pace, isClient: false }, t);

  const fraction = dayFractionNow(tz);
  const lastSyncAt = org.lastSyncedAt ?? lastRun?.at ?? null;
  const age = lastSyncAt ? Date.now() - lastSyncAt.getTime() : Infinity;
  const failing = alerts.some((a) => a.key.startsWith("conn:") || a.key === "accounts");
  const health: WarSnapshot["health"] = failing ? "failing" : age <= STALE_MS ? "fresh" : "stale";
  const syncFresh = age <= FRESH_MS;

  // Today, and what a typical same weekday looks like.
  const todayRow = history.find((r) => String(r.date) === today);
  const same = history.filter((r) => String(r.date) !== today && weekdayOf(String(r.date)) === weekdayOf(today) && (r.spend > 0 || r.conversions > 0));
  const typical = same.length >= 2 ? { spend: same.reduce((a, r) => a + r.spend, 0) / same.length, results: same.reduce((a, r) => a + r.conversions, 0) / same.length } : null;
  const [y, m] = today.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthly = list.reduce((a, c) => a + (c.monthlyBudget ?? 0), 0);

  const byId = (rows: typeof rowsToday) => new Map(rows.map((r) => [r.clientId, r]));
  const todayBy = byId(rowsToday);
  const weekBy = byId(rowsWeek);
  const fortBy = byId(rows14);
  const alertsBy = new Map<string, typeof alerts>();
  for (const a of alerts) if (a.client) alertsBy.set(a.client, [...(alertsBy.get(a.client) ?? []), a]);

  const tiles: WarClient[] = list.map((c) => {
    const now = todayBy.get(c.id);
    const wk = weekBy.get(c.id);
    const trend = fortBy.get(c.id)?.trend ?? [];
    const spendToday = now?.spend ?? 0;
    const typicalSpend = wk ? wk.spend / 7 : 0;
    const cprWeek = wk && wk.conversions ? wk.spend / wk.conversions : null;
    const mine = alertsBy.get(c.name) ?? [];
    let status: Status = mine.some((a) => a.tone === "bad") ? "bad" : mine.length ? "warn" : "ok";
    const reasons = mine.map((a) => a.title);
    const raise = (s: Status) => {
      if (s === "bad" || status === "ok") status = s;
    };

    if (typicalSpend > 0 && spendToday === 0 && fraction >= SILENCE_AFTER && pausedByUs.has(c.id)) {
      // Switched off on purpose from AdNexus: say so, but it isn't a problem.
      reasons.unshift(t("Paused from AdNexus in the last day"));
    } else if (typicalSpend > 0 && spendToday === 0 && fraction >= SILENCE_AFTER) {
      // Without a recent sync, silence may only mean the numbers haven't arrived.
      raise(syncFresh ? "bad" : "warn");
      reasons.unshift(t("No spend recorded today (typically {amount} a day)", { amount: money(typicalSpend, org.currency, { compact: true }) }));
    } else if (typicalSpend > 0 && fraction < 0.6 && spendToday > typicalSpend * 1.5) {
      raise("warn");
      reasons.unshift(t("Spending fast: {spent} already, against {typical} on a typical day", { spent: money(spendToday, org.currency, { compact: true }), typical: money(typicalSpend, org.currency, { compact: true }) }));
    }

    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      status,
      reasons,
      spendToday,
      resultsToday: now?.conversions ?? 0,
      typicalSpend,
      cprWeek,
      cprGoal: c.targetCpr ?? null,
      trend,
    };
  });
  // Only clients that are doing something: spending now, or recently.
  const active = tiles.filter((c) => c.spendToday > 0 || c.typicalSpend > 0 || c.status !== "ok");
  const rank = { bad: 0, warn: 1, ok: 2 } as const;
  active.sort((a, b) => rank[a.status] - rank[b.status] || b.spendToday - a.spendToday);

  const upcoming = eventsBetween(today, addDays(today, 14))
    .map((e) => ({ label: t(e.label), daysAway: Math.max(0, Math.round((Date.parse(e.from) - Date.parse(today)) / 86_400_000)) }))
    .slice(0, 4);

  return {
    generatedAt: new Date().toISOString(),
    dayFraction: fraction,
    currency: org.currency,
    lastSyncAt: lastSyncAt ? lastSyncAt.toISOString() : null,
    health,
    today: { spend: todayRow?.spend ?? 0, results: todayRow?.conversions ?? 0, revenue: todayRow?.revenue ?? 0 },
    typical,
    dayBudget: monthly > 0 ? monthly / daysInMonth : null,
    weekday: new Intl.DateTimeFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${today}T12:00:00Z`)),
    clients: active,
    alerts: alerts.slice(0, 8).map((a) => ({ key: a.key, tone: a.tone, client: a.client, title: a.title, detail: a.detail })),
    upcoming,
  };
}
