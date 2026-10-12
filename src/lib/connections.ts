import { eq } from "drizzle-orm";
import { decryptJson, encryptJson } from "./crypto";
import { connections, getDb, type Platform } from "./db";
import type { Secrets } from "./platforms/types";

export async function loadSecrets(platform: Platform): Promise<Secrets> {
  const [row] = await getDb().select().from(connections).where(eq(connections.platform, platform));
  return row ? decryptJson<Secrets>(row.secrets) : {};
}

export async function saveSecrets(
  platform: Platform,
  secrets: Secrets,
  status: "connected" | "needs_auth" | "error",
  lastError: string | null = null,
) {
  const values = { platform, secrets: encryptJson(secrets), status, lastError, updatedAt: new Date() };
  await getDb()
    .insert(connections)
    .values(values)
    .onConflictDoUpdate({ target: connections.platform, set: values });
}

export async function setStatus(platform: Platform, status: "connected" | "needs_auth" | "error", lastError: string | null) {
  await getDb().update(connections).set({ status, lastError, updatedAt: new Date() }).where(eq(connections.platform, platform));
}
