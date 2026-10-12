import { and, eq } from "drizzle-orm";
import { decryptJson, encryptJson } from "./crypto";
import { connections, getDb, type Platform } from "./db";
import type { Secrets } from "./platforms/types";

const key = (orgId: number, platform: Platform) => and(eq(connections.orgId, orgId), eq(connections.platform, platform));

export async function loadSecrets(orgId: number, platform: Platform): Promise<Secrets> {
  const [row] = await getDb().select().from(connections).where(key(orgId, platform));
  return row ? decryptJson<Secrets>(row.secrets) : {};
}

export async function saveSecrets(
  orgId: number,
  platform: Platform,
  secrets: Secrets,
  status: "connected" | "needs_auth" | "error",
  lastError: string | null = null,
) {
  const values = { orgId, platform, secrets: encryptJson(secrets), status, lastError, updatedAt: new Date() };
  await getDb()
    .insert(connections)
    .values(values)
    .onConflictDoUpdate({ target: [connections.orgId, connections.platform], set: values });
}

export async function setStatus(orgId: number, platform: Platform, status: "connected" | "needs_auth" | "error", lastError: string | null) {
  await getDb().update(connections).set({ status, lastError, updatedAt: new Date() }).where(key(orgId, platform));
}

export async function removeConnection(orgId: number, platform: Platform) {
  await getDb().delete(connections).where(key(orgId, platform));
}
