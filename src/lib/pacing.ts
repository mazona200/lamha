import "server-only";
import { and, between, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { todayISO } from "./config";
import { adAccounts, clients, dailyStats, getDb, notes } from "./db";

export type Pacing = {
  clientId: number;
  name: string;
  slug: string;
  budget: number;
  spent: number; // month to date
  expected: number; // where spend "should" be by today on a straight line
  forecast: number; // month-end if the current daily rate continues
  status: "over" | "under" | "on-track";
  daysLeft: number;
};

// Month-to-date pacing for every client with a monthly budget (or just `clientIds`).
export async function pacing(orgId: number, timeZone: string, clientIds?: number[]): Promise<Pacing[]> {
  const db = getDb();
  const today = todayISO(timeZone);
  const monthStart = `${today.slice(0, 8)}01`;
  const [y, m, d] = today.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const elapsed = d;

  const conds = [eq(clients.orgId, orgId), isNotNull(clients.monthlyBudget)];
  if (clientIds?.length) conds.push(inArray(clients.id, clientIds));
  const budgeted = await db.select().from(clients).where(and(...conds));
  if (!budgeted.length) return [];

  const spend = await db
    .select({ clientId: adAccounts.clientId, spend: sql<number>`coalesce(sum(${dailyStats.spendBase}), 0)::float8` })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .where(and(eq(adAccounts.orgId, orgId), between(dailyStats.date, monthStart, today), inArray(adAccounts.clientId, budgeted.map((c) => c.id))))
    .groupBy(adAccounts.clientId);
  const byClient = new Map(spend.map((r) => [r.clientId, r.spend]));

  return budgeted
    .filter((c) => (c.monthlyBudget ?? 0) > 0)
    .map((c) => {
      const budget = c.monthlyBudget!;
      const spent = byClient.get(c.id) ?? 0;
      const expected = (budget * elapsed) / daysInMonth;
      const forecast = (spent / elapsed) * daysInMonth;
      const ratio = forecast / budget;
      return {
        clientId: c.id,
        name: c.name,
        slug: c.slug,
        budget,
        spent,
        expected,
        forecast,
        status: ratio > 1.1 ? "over" : ratio < 0.9 ? "under" : "on-track",
        daysLeft: daysInMonth - elapsed,
      } as Pacing;
    })
    .sort((a, b) => Math.abs(b.forecast / b.budget - 1) - Math.abs(a.forecast / a.budget - 1));
}

export type ChartNote = { id: number; date: string; text: string; client: string | null; clientId: number | null; visibleToClient: boolean };

// Notes for a date range. Client logins get only notes shared with clients,
// for their client or agency-wide.
export async function notesBetween(orgId: number, from: string, to: string, opts: { clientId?: number; isClient: boolean }): Promise<ChartNote[]> {
  const db = getDb();
  const rows = await db
    .select({ id: notes.id, date: notes.date, text: notes.text, clientId: notes.clientId, visibleToClient: notes.visibleToClient, client: clients.name })
    .from(notes)
    .leftJoin(clients, eq(clients.id, notes.clientId))
    .where(and(eq(notes.orgId, orgId), between(notes.date, from, to)))
    .orderBy(notes.date);
  return rows.filter((n) => {
    if (opts.clientId != null && n.clientId != null && n.clientId !== opts.clientId) return false;
    if (opts.isClient && !n.visibleToClient) return false;
    return true;
  });
}
