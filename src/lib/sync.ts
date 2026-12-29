import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { loadSecrets, saveSecrets, setStatus } from "./connections";
import { adAccounts, adStats, ads, clients, connections, dailyStats, getDb, orgs, syncRuns, type SyncSummary } from "./db";
import { loadConverter, type Converter } from "./fx";
import { clientNameFrom, matchClient, slugify } from "./matching";
import { connectors } from "./platforms";
import { syncStores } from "./storeSync";
import { recordCatches } from "./ledger";
import { AuthError, type AdMeta, type AdRow, type DailyRow } from "./platforms/types";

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

// Syncs one workspace. Each org runs in its own function invocation (see the
// cron route), so one agency with many accounts can't starve the others.
// `refreshDays` narrows the re-pull window (the "auto" refresh only needs today and yesterday).
export async function runOrgSync(orgId: number, trigger: "cron" | "manual" | "auto", opts: { refreshDays?: number } = {}) {
  const db = getDb();
  const started = Date.now();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  if (!org) throw new Error(`Unknown org ${orgId}`);
  const [run] = await db.insert(syncRuns).values({ orgId, trigger, status: "running" }).returning();
  const summary: SyncSummary = { platforms: {}, accountErrors: [], skipped: 0 };
  try {
    await syncPlatforms(orgId, org, summary, started, opts);
    // Online stores (true ROAS) in the time that's left; their errors stay on each store too.
    try {
      for (const r of await syncStores(orgId, { refreshDays: opts.refreshDays, deadline: started + TIME_BUDGET_MS + 30_000 })) {
        if (r.error) summary.accountErrors.push({ account: `Store: ${r.store}`, error: r.error });
      }
    } catch (e: any) {
      // A store problem must never fail the ad-platform sync.
      summary.accountErrors.push({ account: "Stores", error: String(e?.message ?? e) });
    }
  } catch (e) {
    // Never leave a run stuck on "running".
    await db.update(syncRuns).set({ finishedAt: new Date(), status: "failed", summary }).where(eq(syncRuns.id, run.id));
    throw e;
  }

  const failed = Object.values(summary.platforms).some((p) => p.error);
  const status = failed || summary.accountErrors.length || summary.skipped ? "partial" : "ok";
  await db.update(syncRuns).set({ finishedAt: new Date(), status, summary }).where(eq(syncRuns.id, run.id));
  await db.update(orgs).set({ lastSyncedAt: new Date() }).where(eq(orgs.id, orgId));
  // Value ledger: log what's flagged now (never fails the sync).
  await recordCatches(orgId).catch(() => {});
  return { id: run.id, status, summary };
}

async function syncPlatforms(orgId: number, org: typeof orgs.$inferSelect, summary: SyncSummary, started: number, opts: { refreshDays?: number } = {}) {
  const db = getDb();
  const convert = await loadConverter(org.currency);
  const today = todayISO(org.timezone);

  const connected = await db.select({ platform: connections.platform }).from(connections).where(eq(connections.orgId, orgId));
  for (const { platform } of connected) {
    const connector = connectors[platform];
    let secrets: Awaited<ReturnType<typeof loadSecrets>>;
    try {
      secrets = await loadSecrets(orgId, platform);
    } catch {
      // A saved login that can't be decrypted can only be fixed by connecting again.
      summary.platforms[platform] = { accounts: 0, rows: 0, error: "Saved login can’t be read. Reconnect." };
      await setStatus(orgId, platform, "needs_auth", "Saved login can’t be read. Reconnect.");
      continue;
    }
    if (!connector.isReady(secrets)) continue;
    const stat = { accounts: 0, rows: 0 } as SyncSummary["platforms"][string];
    summary.platforms[platform] = stat;

    try {
      if (connector.prepare) {
        const next = await connector.prepare(secrets);
        if (next !== secrets) await saveSecrets(orgId, platform, next, "connected");
        secrets = next;
      }

      // 1. Discover accounts (new client accounts appear automatically).
      for (const a of await connector.listAccounts(secrets)) {
        await db
          .insert(adAccounts)
          .values({
            id: `${orgId}:${platform}:${a.externalId}`,
            orgId,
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
        .where(and(eq(adAccounts.orgId, orgId), eq(adAccounts.platform, platform)))
        .orderBy(sql`${adAccounts.lastSyncedAt} asc nulls first`);
      stat.accounts = accounts.length;

      let authFailure: AuthError | null = null;
      await pool(accounts, CONCURRENCY, async (acct) => {
        if (authFailure || Date.now() - started > TIME_BUDGET_MS) {
          summary.skipped++;
          return;
        }
        const since = addDays(today, -(acct.lastSyncedAt ? (opts.refreshDays ?? REFRESH_DAYS) : BACKFILL_DAYS));
        try {
          const rows = await connector.fetchDaily(
            secrets,
            { externalId: acct.externalId, timezone: acct.timezone, extra: acct.extra },
            since,
            today,
          );
          await saveRows(acct.id, acct.currency, rows, convert);
          if (connector.clicksWhenUntracked) await settleResults(acct.id);
          stat.rows += rows.length;
          if (acct.clientId == null && rows.some((r) => r.spend > 0)) await autoAssign(orgId, acct.id, acct.name);
          await db.update(adAccounts).set({ lastSyncedAt: new Date(), lastError: null }).where(eq(adAccounts.id, acct.id));
          if (connector.fetchAds && Date.now() - started <= TIME_BUDGET_MS) {
            // Creatives are a bonus: a failure here never marks the account as failing.
            try {
              await syncAds(connector, secrets, acct, since, today, convert, opts.refreshDays === undefined);
            } catch (e: any) {
              summary.accountErrors.push({ account: `${connector.label} creatives: ${acct.name}`, error: String(e?.message ?? e) });
            }
          }
        } catch (e: any) {
          if (e instanceof AuthError) authFailure = e;
          summary.accountErrors.push({ account: `${connector.label}: ${acct.name}`, error: e.message });
          await db.update(adAccounts).set({ lastError: String(e.message).slice(0, 500) }).where(eq(adAccounts.id, acct.id));
        }
      });
      if (authFailure) throw authFailure;
      await setStatus(orgId, platform, "connected", null);
    } catch (e: any) {
      stat.error = e.message;
      await setStatus(orgId, platform, e instanceof AuthError ? "needs_auth" : "error", String(e.message).slice(0, 500));
    }
  }

}

// Ad-level pull for one account. An account with no ad history yet gets the
// long backfill (the fatigue check needs each ad's first week), the rest the
// usual refresh window.
async function syncAds(
  connector: (typeof connectors)[keyof typeof connectors],
  secrets: Parameters<(typeof connector)["fetchDaily"]>[0],
  acct: typeof adAccounts.$inferSelect,
  since: string,
  today: string,
  convert: Converter,
  allowBackfill: boolean,
) {
  const db = getDb();
  const [seen] = await db.select({ one: sql<number>`1` }).from(adStats).where(eq(adStats.accountId, acct.id)).limit(1);
  // The short "auto" refresh (someone opened the dashboard) never starts a 90-day pull.
  if (!seen && !allowBackfill) return;
  const from = seen ? since : addDays(today, -BACKFILL_DAYS);
  const stored = await db.select({ id: ads.adId }).from(ads).where(eq(ads.accountId, acct.id));
  const { rows, ads: metas } = await connector.fetchAds!(
    secrets,
    { externalId: acct.externalId, timezone: acct.timezone, extra: acct.extra },
    from,
    today,
    new Set(stored.map((a) => a.id)),
  );
  await saveAds(acct.id, metas, rows);
  await saveAdRows(acct.id, acct.currency, rows, convert);
}

export async function saveAds(accountId: string, metas: AdMeta[], rows: AdRow[]) {
  const db = getDb();
  const campaign = new Map(rows.map((r) => [r.adId, r]));
  const values = metas.map((m) => ({
    accountId,
    adId: m.adId,
    name: m.name,
    campaignId: campaign.get(m.adId)?.campaignId ?? null,
    campaignName: campaign.get(m.adId)?.campaignName ?? null,
    format: m.format,
    thumbnailUrl: m.thumbnailUrl,
    status: m.status,
    updatedAt: new Date(),
  }));
  for (let i = 0; i < values.length; i += 400) {
    await db
      .insert(ads)
      .values(values.slice(i, i + 400))
      .onConflictDoUpdate({
        target: [ads.accountId, ads.adId],
        set: {
          name: sql`excluded.name`,
          campaignId: sql`excluded.campaign_id`,
          campaignName: sql`excluded.campaign_name`,
          // A read that found nothing (unknown / no picture) must not wipe what is already known.
          format: sql`case when excluded.format = 'unknown' then ${ads.format} else excluded.format end`,
          thumbnailUrl: sql`coalesce(excluded.thumbnail_url, ${ads.thumbnailUrl})`,
          status: sql`coalesce(excluded.status, ${ads.status})`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  }
}

export async function saveAdRows(accountId: string, currency: string, rows: AdRow[], convert: Converter) {
  const db = getDb();
  const values = rows.map(({ adName: _n, campaignId: _c, campaignName: _cn, ...r }) => ({
    accountId,
    ...r,
    spendBase: convert(r.spend, currency, r.date),
    revenueBase: convert(r.revenue, currency, r.date),
  }));
  for (let i = 0; i < values.length; i += 400) {
    await db
      .insert(adStats)
      .values(values.slice(i, i + 400))
      .onConflictDoUpdate({
        target: [adStats.accountId, adStats.adId, adStats.date],
        set: {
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

export async function saveRows(accountId: string, currency: string, rows: DailyRow[], convert: Converter) {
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

// Decides what counts as a result per campaign from everything stored, not from
// the days just pulled: a two-day refresh must agree with the 30-day one.
export async function settleResults(accountId: string, db: Pick<ReturnType<typeof getDb>, "execute"> = getDb()) {
  await db.execute(sql`
    with settled as (
      select campaign_id, date,
        case when sum(purchases + leads) over (partition by campaign_id) > 0 then purchases + leads else clicks end as results
      from daily_stats where account_id = ${accountId}
    )
    update daily_stats d set conversions = s.results from settled s
    where d.account_id = ${accountId} and d.campaign_id = s.campaign_id and d.date = s.date and d.conversions is distinct from s.results`);
}

// An account that is spending but belongs to no client: match it to an
// existing client by name, or create a client for it.
async function autoAssign(orgId: number, accountId: string, accountName: string) {
  const db = getDb();
  const all = await db.select().from(clients).where(eq(clients.orgId, orgId)).orderBy(asc(clients.id));
  let client = matchClient(accountName, all);
  if (!client) {
    const name = clientNameFrom(accountName);
    let slug = slugify(name);
    if (all.some((c) => c.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
    [client] = await db.insert(clients).values({ orgId, name, slug }).returning();
  }
  await db
    .update(adAccounts)
    .set({ clientId: client.id })
    .where(and(eq(adAccounts.id, accountId), isNull(adAccounts.clientId)));
}

// After an org changes its reporting currency, re-convert everything stored.
export async function reconvertOrg(orgId: number, currency: string) {
  const db = getDb();
  const convert = await loadConverter(currency);
  const accounts = await db.select().from(adAccounts).where(eq(adAccounts.orgId, orgId));
  for (const a of accounts) {
    const rows = await db.select().from(dailyStats).where(eq(dailyStats.accountId, a.id));
    const values = rows.map((r) => ({
      ...r,
      spendBase: convert(r.spend, a.currency, r.date),
      revenueBase: convert(r.revenue, a.currency, r.date),
    }));
    for (let i = 0; i < values.length; i += 400) {
      await db
        .insert(dailyStats)
        .values(values.slice(i, i + 400))
        .onConflictDoUpdate({
          target: [dailyStats.accountId, dailyStats.campaignId, dailyStats.date],
          set: { spendBase: sql`excluded.spend_base`, revenueBase: sql`excluded.revenue_base` },
        });
    }
    // Ads follow the same currency; skipped quietly if the creative tables aren't there yet.
    try {
      const adRows = await db.select().from(adStats).where(eq(adStats.accountId, a.id));
      const adValues = adRows.map((r) => ({ ...r, spendBase: convert(r.spend, a.currency, r.date), revenueBase: convert(r.revenue, a.currency, r.date) }));
      for (let i = 0; i < adValues.length; i += 400) {
        await db
          .insert(adStats)
          .values(adValues.slice(i, i + 400))
          .onConflictDoUpdate({
            target: [adStats.accountId, adStats.adId, adStats.date],
            set: { spendBase: sql`excluded.spend_base`, revenueBase: sql`excluded.revenue_base` },
          });
      }
    } catch {}
  }
}
