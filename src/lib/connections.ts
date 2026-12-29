import { and, asc, eq, sql } from "drizzle-orm";
import { decryptJson, encryptJson } from "./crypto";
import { adAccounts, connections, getDb, type Platform } from "./db";
import type { DiscoveredAccount, Secrets } from "./platforms/types";

// A workspace can hold several logins per platform: the agency's own, and one
// for each client who has their own ad login. Every ad account is read through
// one of them (ad_accounts.connection_id).
export type Connection = typeof connections.$inferSelect;

const own = (orgId: number, id: number) => and(eq(connections.orgId, orgId), eq(connections.id, id));

export async function listConnections(orgId: number, platform?: Platform): Promise<Connection[]> {
  return getDb().select().from(connections).where(and(eq(connections.orgId, orgId), platform ? eq(connections.platform, platform) : undefined)).orderBy(asc(connections.id));
}

export async function getConnection(orgId: number, id: number): Promise<Connection | undefined> {
  const [row] = await getDb().select().from(connections).where(own(orgId, id));
  return row;
}

export const readSecrets = (c: Connection) => decryptJson<Secrets>(c.secrets);

export async function addConnection(orgId: number, platform: Platform, secrets: Secrets, clientId: number | null): Promise<Connection> {
  const [row] = await getDb().insert(connections).values({ orgId, platform, secrets: encryptJson(secrets), status: "connected", clientId }).returning();
  return row;
}

export async function saveSecrets(id: number, secrets: Secrets) {
  await getDb().update(connections).set({ secrets: encryptJson(secrets), status: "connected", lastError: null, updatedAt: new Date() }).where(eq(connections.id, id));
}

export async function setStatus(id: number, status: Connection["status"], lastError: string | null) {
  await getDb().update(connections).set({ status, lastError, updatedAt: new Date() }).where(eq(connections.id, id));
}

// Its ad accounts and their numbers stay; they just stop updating.
export async function removeConnection(orgId: number, id: number) {
  await getDb().delete(connections).where(own(orgId, id));
}

// Accounts this login should read: ones nobody reads yet, its own, or ones whose
// login has stopped working. An account two logins can see stays with the first.
const takes = sql`(${adAccounts.connectionId} is null or ${adAccounts.connectionId} = excluded.connection_id or exists (select 1 from ${connections} c where c.id = ${adAccounts.connectionId} and c.status <> 'connected'))`;

export async function saveAccounts(conn: Pick<Connection, "id" | "orgId" | "platform" | "clientId">, accounts: DiscoveredAccount[]) {
  for (const a of accounts) {
    const seen = { name: a.name, currency: a.currency, timezone: a.timezone, extra: a.extra ?? {} };
    await getDb()
      .insert(adAccounts)
      .values({ id: `${conn.orgId}:${conn.platform}:${a.externalId}`, orgId: conn.orgId, platform: conn.platform, externalId: a.externalId, connectionId: conn.id, clientId: conn.clientId, ...seen })
      .onConflictDoUpdate({
        target: adAccounts.id,
        set: {
          ...seen,
          connectionId: sql`case when ${takes} then excluded.connection_id else ${adAccounts.connectionId} end`,
          // A login tied to a client fills in accounts that have no client; it never moves one.
          clientId: sql`coalesce(${adAccounts.clientId}, case when ${takes} then excluded.client_id end)`,
        },
      });
  }
}

// Which saved login a fresh sign-in belongs to. `asked` is the one whose
// Reconnect button was clicked. Signing in as someone else there must not
// replace a working login, so that becomes a new one (null).
export async function matchLogin(orgId: number, platform: Platform, accounts: DiscoveredAccount[], asked: number | null): Promise<Connection | null> {
  const [logins, owned] = await Promise.all([
    listConnections(orgId, platform),
    getDb().select({ x: adAccounts.externalId, c: adAccounts.connectionId }).from(adAccounts).where(and(eq(adAccounts.orgId, orgId), eq(adAccounts.platform, platform))),
  ]);
  const found = new Set(accounts.map((a) => a.externalId));
  const of = (id: number) => owned.filter((o) => o.c === id).map((o) => o.x);
  const target = logins.find((l) => l.id === asked);
  if (target) {
    const mine = of(target.id);
    if (!mine.length || mine.some((x) => found.has(x))) return target;
  }
  // The same login added twice: refresh it instead of listing it again.
  return logins.find((l) => found.size > 0 && of(l.id).length === found.size && of(l.id).every((x) => found.has(x))) ?? null;
}
