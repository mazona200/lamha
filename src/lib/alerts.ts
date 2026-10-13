import "server-only";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { alertActions, getDb, users } from "./db";

// A "done" alert stays hidden this long; if the problem is still there after
// that, it comes back.
export const DONE_HIDES_MS = 3 * 24 * 60 * 60 * 1000;

export type AlertState = { action: "assign" | "done" | "reopen"; assigneeId: number | null; assignee?: string; at: Date };

// Latest action per alert key for this workspace (the last 30 days is plenty:
// "done" only hides for three).
export async function alertStates(orgId: number): Promise<Map<string, AlertState>> {
  const db = getDb();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ key: alertActions.key, action: alertActions.action, assigneeId: alertActions.assigneeId, at: alertActions.at, assignee: users.name })
    .from(alertActions)
    .leftJoin(users, eq(users.id, alertActions.assigneeId))
    .where(and(eq(alertActions.orgId, orgId), gte(alertActions.at, since)))
    .orderBy(desc(alertActions.at));
  const out = new Map<string, AlertState>();
  for (const r of rows) if (!out.has(r.key)) out.set(r.key, { action: r.action, assigneeId: r.assigneeId, assignee: r.assignee ?? undefined, at: r.at });
  return out;
}

export const hiddenAsDone = (s: AlertState | undefined) => s?.action === "done" && Date.now() - s.at.getTime() < DONE_HIDES_MS;

// Owners and admins: the people an alert can be assigned to.
export async function teamOf(orgId: number) {
  return getDb()
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.role, ["owner", "admin"])))
    .orderBy(users.name);
}
