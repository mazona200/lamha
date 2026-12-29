import "server-only";
import { and, eq } from "drizzle-orm";
import { clients, getDb } from "./db";

// A client id from a form or link, only if it is this workspace's client.
export async function ownClient(orgId: number, raw: string | null | undefined): Promise<number | null> {
  const id = Number(raw);
  if (!raw || !Number.isInteger(id)) return null;
  const [c] = await getDb().select({ id: clients.id }).from(clients).where(and(eq(clients.id, id), eq(clients.orgId, orgId)));
  return c?.id ?? null;
}
