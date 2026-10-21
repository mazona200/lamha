import "server-only";
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { alertStates, hiddenAsDone } from "./alerts";
import { adAccounts, clients, connections, getDb } from "./db";
import { money } from "./format";
import type { Pacing } from "./pacing";
import { connectors } from "./platforms";
import { byClient, type Range } from "./queries";
import { makeT, type T } from "./i18n";

export type Attention = {
  key: string;
  tone: "bad" | "warn";
  client?: string;
  title: string;
  detail?: string;
  href: string;
  cta: string;
  // Who's on it (set from Needs attention → Assign).
  assignee?: { id: number; name: string };
  // Rough money at stake (reporting currency) and how it was worked out, for the value ledger.
  value?: number;
  basis?: "overspend" | "underspend" | "waste" | "below-goal";
};

// The last seven complete days against the seven before (today is still filling in).
export function lastWeek(timeZone: string): Range {
  const to = addDays(todayISO(timeZone), -1);
  return { key: "custom", label: "Last 7 days", from: addDays(to, -6), to, prevFrom: addDays(to, -13), prevTo: addDays(to, -7), days: 7 };
}

const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;

// Everything that needs someone to act, most urgent first: broken connections,
// failing ad accounts, budgets running over, weekly drops and missed goals.
// Client logins (`isClient`) never see connection problems.
export async function needsAttention(opts: {
  orgId: number;
  timeZone: string;
  currency: string;
  clientIds?: number[];
  pace: Pacing[];
  isClient: boolean;
}, t: T = makeT("en")): Promise<Attention[]> {
  const { orgId, timeZone, currency, clientIds, pace, isClient } = opts;
  const db = getDb();
  const week = lastWeek(timeZone);
  const accountConds = [eq(adAccounts.orgId, orgId), isNotNull(adAccounts.lastError)];
  if (clientIds?.length) accountConds.push(inArray(adAccounts.clientId, clientIds));
  const [broken, failing, rows, info, states] = await Promise.all([
    isClient ? Promise.resolve([]) : db.select().from(connections).where(and(eq(connections.orgId, orgId), ne(connections.status, "connected"))),
    isClient ? Promise.resolve([]) : db.select({ name: adAccounts.name }).from(adAccounts).where(and(...accountConds)),
    byClient(week, { orgId, clientIds }),
    db.select().from(clients).where(eq(clients.orgId, orgId)),
    alertStates(orgId),
  ]);
  const byId = new Map(info.map((c) => [c.id, c]));
  const out: Attention[] = [];

  for (const c of broken) {
    out.push({
      key: `conn:${c.platform}`,
      tone: "bad",
      title: t(c.status === "needs_auth" ? "{platform} needs reconnecting" : "{platform} isn’t syncing", { platform: connectors[c.platform].label }),
      detail: c.lastError ?? t("Numbers from this platform may be out of date."),
      href: "/app/connections",
      cta: t("Reconnect"),
    });
  }
  if (failing.length) {
    out.push({
      key: "accounts",
      tone: "bad",
      title: failing.length === 1 ? t("{name} failed to sync", { name: failing[0].name }) : t("{n} ad accounts failed to sync", { n: failing.length }),
      detail: t("Check the account’s access in the ad platform, then sync again."),
      href: "/app/sync",
      cta: t("See errors"),
    });
  }

  for (const p of pace) {
    const href = `/app/clients/${p.slug}`;
    if (p.status === "over") {
      out.push({ key: `pace:${p.clientId}`, tone: "bad", client: p.name, title: t("Will overspend by {amount}", { amount: money(p.forecast - p.budget, currency, { compact: true }) }), detail: t("{spent} of {budget} spent, {n} days left", { spent: money(p.spent, currency, { compact: true }), budget: money(p.budget, currency, { compact: true }), n: p.daysLeft }), href, cta: t("Review"), value: p.forecast - p.budget, basis: "overspend" });
    } else if (p.status === "under" && p.forecast < p.budget * 0.8) {
      out.push({ key: `pace:${p.clientId}`, tone: "warn", client: p.name, title: t("Will underspend by {amount}", { amount: money(p.budget - p.forecast, currency, { compact: true }) }), detail: t("On pace for {forecast} of {budget}", { forecast: money(p.forecast, currency, { compact: true }), budget: money(p.budget, currency, { compact: true }) }), href, cta: t("Review"), value: p.budget - p.forecast, basis: "underspend" });
    }
  }

  for (const r of rows) {
    if (r.clientId == null || !r.slug) continue;
    const c = byId.get(r.clientId);
    const href = `/app/clients/${r.slug}`;
    const cpr = r.conversions ? r.spend / r.conversions : NaN;
    const prevCpr = r.prevConversions ? r.prevSpend / r.prevConversions : NaN;
    const roas = r.spend ? r.revenue / r.spend : NaN;
    if (r.prevConversions >= 10 && r.conversions < r.prevConversions * 0.7) {
      out.push({ key: `drop:${r.clientId}`, tone: "bad", client: r.name, title: t("Results down {pct} this week", { pct: pct(r.conversions / r.prevConversions - 1) }), detail: t("{cur} vs {prev} the week before", { cur: r.conversions.toLocaleString("en-US"), prev: r.prevConversions.toLocaleString("en-US") }), href, cta: t("Look"), value: Math.max(0, r.spend - r.conversions * prevCpr), basis: "waste" });
    } else if (r.conversions >= 5 && r.prevConversions >= 5 && cpr > prevCpr * 1.3) {
      out.push({ key: `cpr:${r.clientId}`, tone: "warn", client: r.name, title: t("Cost per result up {pct} this week", { pct: pct(cpr / prevCpr - 1) }), detail: t("{cur} vs {prev} the week before", { cur: money(cpr, currency), prev: money(prevCpr, currency) }), href, cta: t("Look"), value: Math.max(0, r.spend - r.conversions * prevCpr), basis: "waste" });
    }
    if (c?.targetCpr && r.conversions >= 3 && cpr > c.targetCpr * 1.1) {
      out.push({ key: `goal-cpr:${r.clientId}`, tone: cpr > c.targetCpr * 1.3 ? "bad" : "warn", client: r.name, title: t("Cost per result above goal"), detail: t("{value} this week vs a goal of {goal}", { value: money(cpr, currency), goal: money(c.targetCpr, currency) }), href, cta: t("Look"), value: Math.max(0, r.spend - r.conversions * c.targetCpr), basis: "below-goal" });
    }
    if (c?.targetRoas && r.spend > 0 && Number.isFinite(roas) && roas < c.targetRoas * 0.9) {
      out.push({ key: `goal-roas:${r.clientId}`, tone: roas < c.targetRoas * 0.7 ? "bad" : "warn", client: r.name, title: t("ROAS below goal"), detail: t("{value} this week vs a goal of {goal}", { value: `${roas.toFixed(2)}×`, goal: `${c.targetRoas}×` }), href, cta: t("Look"), value: Math.max(0, r.spend - r.revenue / c.targetRoas), basis: "below-goal" });
    }
  }

  // Handled ones stay hidden for a few days; assigned ones show who's on it.
  return out
    .filter((a) => !hiddenAsDone(states.get(a.key)))
    .map((a) => {
      const st = states.get(a.key);
      return st?.action === "assign" && st.assigneeId != null && st.assignee ? { ...a, assignee: { id: st.assigneeId, name: st.assignee } } : a;
    })
    .sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "bad" ? -1 : 1));
}
