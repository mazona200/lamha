import "server-only";
import { and, count, desc, eq, isNull, lt, or } from "drizzle-orm";
import { headers } from "next/headers";
import { after } from "next/server";
import { connections, getDb, orgs, stores, syncRuns } from "./db";

const STALE_MS = 60 * 60 * 1000;

// The daily cron (Hobby plan) leaves "today" empty most of the day. When
// someone opens the dashboard and the last sync is over an hour old, pull
// today and yesterday in the background; the next page load shows them.
// `staleMs` defaults to an hour; the war room asks for fresher numbers.
export async function refreshIfStale(orgId: number, staleMs = STALE_MS) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return;
  const db = getDb();
  const [[last], [{ n }], [{ n: shops }]] = await Promise.all([
    db.select({ at: syncRuns.startedAt }).from(syncRuns).where(eq(syncRuns.orgId, orgId)).orderBy(desc(syncRuns.startedAt)).limit(1),
    db.select({ n: count() }).from(connections).where(eq(connections.orgId, orgId)),
    db.select({ n: count() }).from(stores).where(eq(stores.orgId, orgId)),
  ]);
  if ((!n && !shops) || (last && Date.now() - last.at.getTime() < staleMs)) return;
  // Several page loads can arrive at once; the row lock lets exactly one claim the refresh.
  const cutoff = new Date(Date.now() - staleMs);
  const claimed = await db
    .update(orgs)
    .set({ refreshClaimedAt: new Date() })
    .where(and(eq(orgs.id, orgId), or(isNull(orgs.refreshClaimedAt), lt(orgs.refreshClaimedAt, cutoff))))
    .returning({ id: orgs.id });
  if (!claimed.length) return;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return;
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  after(() =>
    fetch(`${origin}/api/sync/org/${orgId}?mode=refresh`, { method: "POST", headers: { authorization: `Bearer ${secret}` } }).catch(() => {}),
  );
}
