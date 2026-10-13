import "server-only";
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { alertStates, hiddenAsDone } from "./alerts";
import { adAccounts, clients, connections, getDb } from "./db";
import { money } from "./format";
import type { Pacing } from "./pacing";
import { connectors } from "./platforms";
import { byClient, type Range } from "./queries";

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
}): Promise<Attention[]> {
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
      title: `${connectors[c.platform].label} ${c.status === "needs_auth" ? "needs reconnecting" : "isn’t syncing"}`,
      detail: c.lastError ?? "Numbers from this platform may be out of date.",
      href: "/app/connections",
      cta: "Reconnect",
    });
  }
  if (failing.length) {
    out.push({
      key: "accounts",
      tone: "bad",
      title: failing.length === 1 ? `${failing[0].name} failed to sync` : `${failing.length} ad accounts failed to sync`,
      detail: "Check the account’s access in the ad platform, then sync again.",
      href: "/app/sync",
      cta: "See errors",
    });
  }

  for (const p of pace) {
    const href = `/app/clients/${p.slug}`;
    if (p.status === "over") {
      out.push({ key: `pace:${p.clientId}`, tone: "bad", client: p.name, title: `Will overspend by ${money(p.forecast - p.budget, currency, { compact: true })}`, detail: `${money(p.spent, currency, { compact: true })} of ${money(p.budget, currency, { compact: true })} spent, ${p.daysLeft} days left`, href, cta: "Review" });
    } else if (p.status === "under" && p.forecast < p.budget * 0.8) {
      out.push({ key: `pace:${p.clientId}`, tone: "warn", client: p.name, title: `Will underspend by ${money(p.budget - p.forecast, currency, { compact: true })}`, detail: `On pace for ${money(p.forecast, currency, { compact: true })} of ${money(p.budget, currency, { compact: true })}`, href, cta: "Review" });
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
      out.push({ key: `drop:${r.clientId}`, tone: "bad", client: r.name, title: `Results down ${pct(r.conversions / r.prevConversions - 1)} this week`, detail: `${r.conversions.toLocaleString("en-US")} vs ${r.prevConversions.toLocaleString("en-US")} the week before`, href, cta: "Look" });
    } else if (r.conversions >= 5 && r.prevConversions >= 5 && cpr > prevCpr * 1.3) {
      out.push({ key: `cpr:${r.clientId}`, tone: "warn", client: r.name, title: `Cost per result up ${pct(cpr / prevCpr - 1)} this week`, detail: `${money(cpr, currency)} vs ${money(prevCpr, currency)} the week before`, href, cta: "Look" });
    }
    if (c?.targetCpr && r.conversions >= 3 && cpr > c.targetCpr * 1.1) {
      out.push({ key: `goal-cpr:${r.clientId}`, tone: cpr > c.targetCpr * 1.3 ? "bad" : "warn", client: r.name, title: `Cost per result above goal`, detail: `${money(cpr, currency)} this week vs a goal of ${money(c.targetCpr, currency)}`, href, cta: "Look" });
    }
    if (c?.targetRoas && r.spend > 0 && Number.isFinite(roas) && roas < c.targetRoas * 0.9) {
      out.push({ key: `goal-roas:${r.clientId}`, tone: roas < c.targetRoas * 0.7 ? "bad" : "warn", client: r.name, title: `ROAS below goal`, detail: `${roas.toFixed(2)}× this week vs a goal of ${c.targetRoas}×`, href, cta: "Look" });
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
