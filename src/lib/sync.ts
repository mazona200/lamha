import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { loadSecrets, saveSecrets, setStatus } from "./connections";
import { adAccounts, clients, connections, dailyStats, getDb, syncRuns, type SyncSummary } from "./db";
import { loadConverter, refreshFxRates } from "./fx";
import { clientNameFrom, matchClient, slugify } from "./matching";
import { connectors } from "./platforms";
import { AuthError, type DailyRow } from "./platforms/types";

// Platforms keep revising recent numbers (late conversions, invalid clicks), so
// every run re-pulls the last 30 days. A brand-new account gets 90 days.
const REFRESH_DAYS = 30;
const BACKFILL_DAYS = 90;
// Vercel stops the function at 300s; stop starting new accounts well before.
// Anything skipped is first in line next run (ordered by lastSyncedAt).
const TIME_BUDGET_MS = 230_000;
const CONCURRENCY = 3;

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

export async function runSync(trigger: "cron" | "manual") {
  const db = getDb();
  const started = Date.now();
  const [run] = await db.insert(syncRuns).values({ trigger, status: "running" }).returning();
  const summary: SyncSummary = { platforms: {}, accountErrors: [], skipped: 0 };

  try {
    await refreshFxRates();
  } catch (e: any) {
    summary.accountErrors.push({ account: "Exchange rates", error: e.message });
  }
  const convert = await loadConverter();
  const today = todayISO();

  const connected = await db.select({ platform: connections.platform }).from(connections);
  for (const { platform } of connected) {
    const connector = connectors[platform];
    let secrets = await loadSecrets(platform);
    if (!connector.isReady(secrets)) continue;
    const stat = { accounts: 0, rows: 0 } as SyncSummary["platforms"][string];
    summary.platforms[platform] = stat;

    try {
      if (connector.prepare) {
        const next = await connector.prepare(secrets);
        if (next !== secrets) await saveSecrets(platform, next, "connected");
        secrets = next;
      }

      // 1. Discover accounts (new client accounts appear automatically).
      for (const a of await connector.listAccounts(secrets)) {
        await db
          .insert(adAccounts)
          .values({
            id: `${platform}:${a.externalId}`,
            platform,
            externalId: a.externalId,
            name: a.name,
            currency: a.currency,
            timezone: a.timezone,
            extra: a.extra ?? {},
          })
          .onConflictDoUpdate({
            target: adAccounts.id,
            set: { name: a.name, currency: a.currency, timezone: a.timezone, extra: a.extra ?? {} },
          });
      }

      // 2. Pull daily campaign stats, least recently synced first.
      const accounts = await db
        .select()
        .from(adAccounts)
        .where(eq(adAccounts.platform, platform))
        .orderBy(sql`${adAccounts.lastSyncedAt} asc nulls first`);
      stat.accounts = accounts.length;

      let authFailure: AuthError | null = null;
      await pool(accounts, CONCURRENCY, async (acct) => {
        if (authFailure || Date.now() - started > TIME_BUDGET_MS) {
          summary.skipped++;
          return;
        }
        const since = addDays(today, -(acct.lastSyncedAt ? REFRESH_DAYS : BACKFILL_DAYS));
        try {
          const rows = await connector.fetchDaily(
            secrets,
            { externalId: acct.externalId, timezone: acct.timezone, extra: acct.extra },
            since,
            today,
          );
          await saveRows(acct.id, acct.currency, rows, convert);
          stat.rows += rows.length;
          if (acct.clientId == null && rows.some((r) => r.spend > 0)) await autoAssign(acct.id, acct.name);
          await db.update(adAccounts).set({ lastSyncedAt: new Date(), lastError: null }).where(eq(adAccounts.id, acct.id));
        } catch (e: any) {
          if (e instanceof AuthError) authFailure = e;
          summary.accountErrors.push({ account: `${connector.label}: ${acct.name}`, error: e.message });
          await db.update(adAccounts).set({ lastError: String(e.message).slice(0, 500) }).where(eq(adAccounts.id, acct.id));
        }
      });
      if (authFailure) throw authFailure;
      await setStatus(platform, "connected", null);
    } catch (e: any) {
      stat.error = e.message;
      await setStatus(platform, e instanceof AuthError ? "needs_auth" : "error", String(e.message).slice(0, 500));
    }
  }

  const failed = Object.values(summary.platforms).some((p) => p.error);
  const status = failed || summary.accountErrors.length || summary.skipped ? "partial" : "ok";
  await db.update(syncRuns).set({ finishedAt: new Date(), status, summary }).where(eq(syncRuns.id, run.id));
  return { id: run.id, status, summary };
}

async function saveRows(
  accountId: string,
  currency: string,
  rows: DailyRow[],
  convert: (amount: number, currency: string, date: string) => number,
) {
  const db = getDb();
  const values = rows.map((r) => ({
    accountId,
    ...r,
    campaignName: r.campaignName ?? r.campaignId,
    spendBase: convert(r.spend, currency, r.date),
    revenueBase: convert(r.revenue, currency, r.date),
  }));
  for (let i = 0; i < values.length; i += 400) {
    await db
      .insert(dailyStats)
      .values(values.slice(i, i + 400))
      .onConflictDoUpdate({
        target: [dailyStats.accountId, dailyStats.campaignId, dailyStats.date],
        set: {
          campaignName: sql`excluded.campaign_name`,
          spend: sql`excluded.spend`,
          spendBase: sql`excluded.spend_base`,
          impressions: sql`excluded.impressions`,
          clicks: sql`excluded.clicks`,
          conversions: sql`excluded.conversions`,
          leads: sql`excluded.leads`,
          purchases: sql`excluded.purchases`,
          messages: sql`excluded.messages`,
          revenue: sql`excluded.revenue`,
          revenueBase: sql`excluded.revenue_base`,
        },
      });
  }
}

// An account that is spending but belongs to no client: match it to an
// existing client by name, or create a client for it.
async function autoAssign(accountId: string, accountName: string) {
  const db = getDb();
  const all = await db.select().from(clients).orderBy(asc(clients.id));
  let client = matchClient(accountName, all);
  if (!client) {
    const name = clientNameFrom(accountName);
    let slug = slugify(name);
    if (all.some((c) => c.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
    [client] = await db.insert(clients).values({ name, slug }).returning();
  }
  await db
    .update(adAccounts)
    .set({ clientId: client.id })
    .where(and(eq(adAccounts.id, accountId), isNull(adAccounts.clientId)));
}
