import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { adAccounts, connections, getDb, PLATFORMS, type Platform } from "./db";

// How far to trust the numbers on screen: ad accounts whose last sync failed,
// connections that need a new login, and accounts nobody has synced for over a
// day. A platform that fails to sync shows as low or zero spend, which looks
// like real data, so this is what tells people it isn't.
export type DataHealth = {
  level: "ok" | "warn" | "bad";
  failing: { name: string; platform: Platform; error: string }[];
  broken: Platform[];
  stale: number;
  // The oldest successful sync across the accounts in scope: data is complete up to about here.
  asOf: Date | null;
};

const STALE_MS = 36 * 60 * 60 * 1000;

// `clientIds` limits it to one client's accounts (and the platforms they use).
export async function dataHealth(orgId: number, clientIds?: number[]): Promise<DataHealth> {
  const db = getDb();
  const conds = [eq(adAccounts.orgId, orgId), inArray(adAccounts.platform, [...PLATFORMS])];
  if (clientIds?.length) conds.push(inArray(adAccounts.clientId, clientIds));
  const [accounts, conns] = await Promise.all([
    db.select({ name: adAccounts.name, platform: adAccounts.platform, lastError: adAccounts.lastError, lastSyncedAt: adAccounts.lastSyncedAt, connectionId: adAccounts.connectionId }).from(adAccounts).where(and(...conds)),
    db.select({ id: connections.id, platform: connections.platform, status: connections.status }).from(connections).where(eq(connections.orgId, orgId)),
  ]);
  const used = new Set(accounts.map((a) => a.connectionId));
  const broken = [...new Set(conns.filter((c) => c.status !== "connected" && used.has(c.id)).map((c) => c.platform))];
  const failing = accounts.filter((a) => a.lastError).map((a) => ({ name: a.name, platform: a.platform as Platform, error: a.lastError! }));
  const cutoff = Date.now() - STALE_MS;
  const stale = accounts.filter((a) => !a.lastError && a.lastSyncedAt && a.lastSyncedAt.getTime() < cutoff).length;
  const synced = accounts.map((a) => a.lastSyncedAt).filter((d): d is Date => d != null);
  return {
    level: failing.length || broken.length ? "bad" : stale ? "warn" : "ok",
    failing,
    broken,
    stale,
    asOf: synced.length ? new Date(Math.min(...synced.map((d) => d.getTime()))) : null,
  };
}
