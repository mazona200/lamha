import "server-only";
import { and, asc, between, eq, inArray, isNull } from "drizzle-orm";
import { alertStates } from "./alerts";
import { lastWeek, needsAttention, type Attention } from "./attention";
import { catches, clients, getDb, orgs } from "./db";
import { money } from "./format";
import { makeT } from "./i18n";
import { pacing } from "./pacing";
import { byClient } from "./queries";

// A client that spent steadily all week and nothing yesterday: campaigns
// stopped (card declined, rejected ads, paused by mistake).
async function stoppedClients(orgId: number, timeZone: string, currency: string, t: ReturnType<typeof makeT>): Promise<Attention[]> {
  const rows = await byClient(lastWeek(timeZone), { orgId });
  const out: Attention[] = [];
  for (const r of rows) {
    if (r.clientId == null || !r.slug || r.trend.length < 7) continue;
    const before = r.trend.slice(0, -1);
    const active = before.filter((v) => v > 0).length;
    const avg = before.reduce((a, v) => a + v, 0) / before.length;
    if (r.trend[r.trend.length - 1] === 0 && active >= 4 && avg > 0) {
      out.push({
        key: `stopped:${r.clientId}`,
        tone: "bad",
        client: r.name,
        title: t("Ads stopped spending"),
        detail: t("Nothing spent yesterday, against {amount} a day before", { amount: money(avg, currency, { compact: true }) }),
        href: `/app/clients/${r.slug}`,
        cta: t("Look"),
        value: avg,
        basis: "underspend",
      });
    }
  }
  return out;
}

// Runs after every sync: opens a row for each new issue, refreshes the ones
// still showing, and closes the ones that went away.
export async function recordCatches(orgId: number) {
  const db = getDb();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  if (!org) return;
  const t = makeT(org.lang);
  const pace = await pacing(orgId, org.timezone);
  const [alerts, stopped, list, open] = await Promise.all([
    needsAttention({ orgId, timeZone: org.timezone, currency: org.currency, pace, isClient: false }, t),
    stoppedClients(orgId, org.timezone, org.currency, t),
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, orgId)),
    db.select().from(catches).where(and(eq(catches.orgId, orgId), isNull(catches.resolvedAt))),
  ]);
  const idOf = new Map(list.map((c) => [c.name, c.id]));
  const now = new Date();
  const current = [...alerts, ...stopped];
  const seen = new Set<string>();
  for (const a of current) {
    if (seen.has(a.key)) continue;
    seen.add(a.key);
    const row = open.find((o) => o.key === a.key);
    const value = Math.max(0, a.value ?? 0);
    if (row) {
      // Keep the largest estimate seen while it was open.
      await db.update(catches).set({ lastSeenAt: now, title: a.title, detail: a.detail ?? null, value: Math.max(row.value, value), tone: a.tone }).where(eq(catches.id, row.id));
    } else {
      await db.insert(catches).values({
        orgId,
        clientId: a.client ? idOf.get(a.client) ?? null : null,
        key: a.key,
        tone: a.tone,
        title: a.title,
        detail: a.detail ?? null,
        value,
        basis: a.basis ?? null,
        detectedAt: now,
        lastSeenAt: now,
      });
    }
  }
  const gone = open.filter((o) => !seen.has(o.key)).map((o) => o.id);
  if (gone.length) await db.update(catches).set({ resolvedAt: now }).where(inArray(catches.id, gone));
}

export type LedgerItem = typeof catches.$inferSelect & { clientName: string | null; handledBy: string | null };

// One month of catches (by detection date), newest first, with who handled each.
export async function ledgerMonth(orgId: number, month: string, clientId?: number): Promise<LedgerItem[]> {
  const db = getDb();
  const [y, m] = month.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 1) - 1);
  const conds = [eq(catches.orgId, orgId), between(catches.detectedAt, from, to)];
  if (clientId != null) conds.push(eq(catches.clientId, clientId));
  const [rows, states] = await Promise.all([
    db.select({ c: catches, clientName: clients.name }).from(catches).leftJoin(clients, eq(clients.id, catches.clientId)).where(and(...conds)).orderBy(asc(catches.detectedAt)),
    alertStates(orgId),
  ]);
  return rows
    .map(({ c, clientName }) => {
      const st = states.get(c.key);
      const handled = st && (st.action === "done" || st.action === "assign") && st.at >= c.detectedAt ? st.assignee ?? null : null;
      return { ...c, clientName, handledBy: handled };
    })
    .reverse();
}

export function ledgerSummary(items: LedgerItem[]) {
  const fixed = items.filter((i) => i.resolvedAt);
  const hours = fixed.map((i) => (i.resolvedAt!.getTime() - i.detectedAt.getTime()) / 3_600_000).sort((a, b) => a - b);
  return {
    count: items.length,
    clients: new Set(items.map((i) => i.clientId).filter((x) => x != null)).size,
    value: items.reduce((a, i) => a + i.value, 0),
    fixed: fixed.length,
    medianHours: hours.length ? hours[Math.floor(hours.length / 2)] : null,
    critical: items.filter((i) => i.tone === "bad").length,
  };
}
