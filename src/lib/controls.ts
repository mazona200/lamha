import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { loadSecrets } from "./connections";
import { actionLog, adAccounts, ads, clients, connections, dailyStats, getDb, PLATFORMS, type ActionKind, type Platform } from "./db";
import { connectors } from "./platforms";
import type { Session } from "./session";

// Pausing and resuming campaigns and ads from AdNexus. Everything here assumes
// the caller is staff; every call re-checks that the target belongs to the
// caller's workspace and writes an audit row, whether it works or not.

// "off": this deployment hasn't opted in. "connect": Meta isn't connected.
// "reconnect": connected, but without permission to change things.
export type ControlState = "off" | "connect" | "reconnect" | "ready";

export async function controlState(orgId: number, platform: Platform = "meta"): Promise<ControlState> {
  const manage = connectors[platform].manage;
  // Opt-in per deployment: Meta must have approved the manage-ads permission for the app first.
  if (!manage || process.env.META_ENABLE_ACTIONS !== "1") return "off";
  const [row] = await getDb().select({ status: connections.status }).from(connections).where(and(eq(connections.orgId, orgId), eq(connections.platform, platform)));
  if (!row) return "connect";
  let secrets;
  try {
    secrets = await loadSecrets(orgId, platform);
  } catch {
    return "reconnect";
  }
  return row.status === "connected" && manage.allowed(secrets) ? "ready" : "reconnect";
}

export type Outcome = { ok: boolean; message: string };

// Live status of a handful of campaigns or ads; empty on any failure (the page
// then simply shows no status instead of failing).
export async function liveStatuses(orgId: number, kind: ActionKind, ids: string[], platform: Platform = "meta"): Promise<Map<string, string>> {
  const manage = connectors[platform].manage;
  if (!manage || !ids.length) return new Map();
  try {
    const secrets = await loadSecrets(orgId, platform);
    const timeout = new Promise<Map<string, string>>((r) => setTimeout(() => r(new Map()), 5000));
    return await Promise.race([manage.statuses(secrets, kind, ids), timeout]);
  } catch {
    return new Map();
  }
}

export async function changeStatus(
  session: Session,
  input: { accountId: string; kind: ActionKind; targetId: string; to: "paused" | "active" },
): Promise<Outcome> {
  const db = getDb();
  const { accountId, kind, targetId, to } = input;
  const [account] = await db.select().from(adAccounts).where(and(eq(adAccounts.id, accountId), eq(adAccounts.orgId, session.orgId)));
  if (!account || !(PLATFORMS as readonly string[]).includes(account.platform)) return { ok: false, message: "That ad account can’t be changed from here." };
  const platform = account.platform as Platform;
  const manage = connectors[platform].manage;
  if (!manage) return { ok: false, message: "That ad account can’t be changed from here." };

  // The target must be one of this account's own campaigns / ads as AdNexus knows them.
  let name: string | undefined;
  if (kind === "campaign") {
    const [row] = await db
      .select({ name: dailyStats.campaignName })
      .from(dailyStats)
      .where(and(eq(dailyStats.accountId, accountId), eq(dailyStats.campaignId, targetId)))
      .orderBy(desc(dailyStats.date))
      .limit(1);
    name = row?.name;
  } else {
    const [row] = await db.select({ name: ads.name }).from(ads).where(and(eq(ads.accountId, accountId), eq(ads.adId, targetId)));
    name = row?.name;
  }
  if (!name) return { ok: false, message: "That campaign or ad isn’t in this workspace." };

  if ((await controlState(session.orgId, platform)) !== "ready") {
    return { ok: false, message: "Managing ads from AdNexus isn’t set up for this connection. Reconnect the platform and allow it to manage ads." };
  }

  const log = (status: "done" | "failed", error?: string) =>
    db.insert(actionLog).values({
      orgId: session.orgId,
      userId: session.userId,
      userName: session.name,
      clientId: account.clientId,
      accountId,
      platform,
      kind,
      targetId,
      targetName: name!,
      action: to === "paused" ? "pause" : "resume",
      status,
      error: error ?? null,
    });

  try {
    const secrets = await loadSecrets(session.orgId, platform);
    await manage.setStatus(secrets, { kind, id: targetId }, to);
  } catch (e: any) {
    const code = e?.body?.error?.code;
    const message = code === 200 || code === 10 || code === 190 ? "The platform didn’t allow this. Reconnect it and allow managing ads." : String(e?.message ?? e).slice(0, 300);
    await log("failed", message);
    return { ok: false, message };
  }
  await log("done");
  // Keep the creative gallery honest until the next sync brings the real status.
  if (kind === "ad") await db.update(ads).set({ status: to === "paused" ? "PAUSED" : "ACTIVE" }).where(and(eq(ads.accountId, accountId), eq(ads.adId, targetId)));
  return { ok: true, message: to === "paused" ? "Paused." : "Resumed." };
}

export type LoggedAction = typeof actionLog.$inferSelect & { clientName: string | null };

export async function recentActions(orgId: number, limit = 20): Promise<LoggedAction[]> {
  const rows = await getDb()
    .select({ a: actionLog, clientName: clients.name })
    .from(actionLog)
    .leftJoin(clients, eq(clients.id, actionLog.clientId))
    .where(eq(actionLog.orgId, orgId))
    .orderBy(desc(actionLog.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r.a, clientName: r.clientName }));
}

// Clients with something paused from AdNexus in the last day and not resumed
// since. A paused client isn't "silent": the war room shouldn't raise that as a problem.
export async function recentlyPausedClients(orgId: number): Promise<Set<number>> {
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await getDb()
      .select({ clientId: actionLog.clientId, key: sql<string>`${actionLog.accountId} || '|' || ${actionLog.kind} || '|' || ${actionLog.targetId}`, action: actionLog.action })
      .from(actionLog)
      .where(and(eq(actionLog.orgId, orgId), eq(actionLog.status, "done"), gte(actionLog.createdAt, since)))
      .orderBy(desc(actionLog.createdAt));
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) if (!latest.has(r.key)) latest.set(r.key, r);
    return new Set([...latest.values()].filter((r) => r.action === "pause" && r.clientId != null).map((r) => r.clientId!));
  } catch {
    return new Set(); // table not migrated yet
  }
}
