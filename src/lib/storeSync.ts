import { and, between, eq } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { decryptJson, encryptJson } from "./crypto";
import { clients, getDb, orgs, storeDaily, stores, type StoreKind } from "./db";
import { loadConverter, type Converter } from "./fx";
import { AuthError } from "./platforms/types";
import { storeConnectors } from "./stores";
import { toDays, type StoreSecrets } from "./stores/types";

// Cash-on-delivery orders get cancelled or returned for weeks after they're
// placed, so every run re-reads the last 45 days. A new store gets 90.
const REFRESH_DAYS = 45;
const BACKFILL_DAYS = 90;

type Store = typeof stores.$inferSelect;

// Checks the credentials, saves the store, and pulls its first 90 days.
export async function addStore(orgId: number, clientId: number, kind: StoreKind, secrets: StoreSecrets) {
  const db = getDb();
  const [owner] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.id, clientId), eq(clients.orgId, orgId)));
  if (!owner) throw new Error("Unknown client.");
  const c = storeConnectors[kind];
  const ready = c.prepare ? await c.prepare(secrets) : secrets;
  const info = await c.verify(ready);
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  const values = {
    orgId,
    clientId,
    kind,
    name: info.name,
    domain: info.domain,
    currency: /^[A-Z]{3}$/.test(info.currency) ? info.currency : org.currency,
    timezone: info.timezone ?? org.timezone,
    secrets: encryptJson(ready),
    status: "connected" as const,
    lastError: null,
  };
  const [store] = await db
    .insert(stores)
    .values(values)
    .onConflictDoUpdate({ target: [stores.orgId, stores.kind, stores.domain], set: { ...values, lastSyncedAt: null } })
    .returning();
  const result = await syncStore(store, await loadConverter(org.currency), todayISO(org.timezone));
  return { store, ...result };
}

export async function removeStore(orgId: number, id: number) {
  await getDb().delete(stores).where(and(eq(stores.id, id), eq(stores.orgId, orgId)));
}

export async function syncStore(store: Store, convert: Converter, today: string, refreshDays?: number): Promise<{ days: number; orders: number; error?: string }> {
  const db = getDb();
  const c = storeConnectors[store.kind];
  try {
    let secrets = decryptJson<StoreSecrets>(store.secrets);
    if (c.prepare) {
      const next = await c.prepare(secrets);
      if (next !== secrets) await db.update(stores).set({ secrets: encryptJson(next) }).where(eq(stores.id, store.id));
      secrets = next;
    }
    const since = addDays(today, -(store.lastSyncedAt ? (refreshDays ?? REFRESH_DAYS) : BACKFILL_DAYS));
    const orders = await c.fetchOrders(secrets, { timezone: store.timezone }, since, today);
    const days = toDays(orders, since, today);
    const rows = days.map((d) => ({
      storeId: store.id,
      ...d,
      revenueBase: convert(d.revenue, store.currency, d.date),
      lostBase: convert(d.lost, store.currency, d.date),
    }));
    // Replace the whole window: a day whose orders were all removed must go to zero.
    await db.delete(storeDaily).where(and(eq(storeDaily.storeId, store.id), between(storeDaily.date, since, today)));
    for (let i = 0; i < rows.length; i += 400) await db.insert(storeDaily).values(rows.slice(i, i + 400));
    await db.update(stores).set({ lastSyncedAt: new Date(), status: "connected", lastError: null }).where(eq(stores.id, store.id));
    return { days: days.length, orders: days.reduce((a, d) => a + d.orders, 0) };
  } catch (e: any) {
    const msg = String(e?.message ?? e).slice(0, 500);
    await db.update(stores).set({ status: e instanceof AuthError ? "needs_auth" : "error", lastError: msg }).where(eq(stores.id, store.id));
    return { days: 0, orders: 0, error: msg };
  }
}

// Part of every workspace sync (lib/sync.ts). Errors stay on the store's row.
export async function syncStores(orgId: number, opts: { refreshDays?: number; deadline?: number } = {}) {
  const db = getDb();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  const list = await db.select().from(stores).where(eq(stores.orgId, orgId));
  if (!list.length) return [];
  const convert = await loadConverter(org.currency);
  const today = todayISO(org.timezone);
  const out: { store: string; error?: string }[] = [];
  for (const s of list) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    const r = await syncStore(s, convert, today, opts.refreshDays);
    out.push({ store: s.name, error: r.error });
  }
  return out;
}
