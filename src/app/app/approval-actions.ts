"use server";

// Every action re-reads the session; clients can only decide their own client's requests.
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Result } from "./actions";
import { requireAdmin, requireSession } from "@/lib/auth";
import { approvals, clients, getDb } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

const KINDS = ["budget", "creative", "campaign", "other"] as const;
const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);

async function clientPath(id: number) {
  const [c] = await getDb().select({ slug: clients.slug }).from(clients).where(eq(clients.id, id));
  return c ? `/app/clients/${c.slug}` : "/app";
}

export async function requestApproval(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const clientId = Number(fd.get("clientId"));
  const [client] = await getDb().select().from(clients).where(and(eq(clients.id, clientId), eq(clients.orgId, s.orgId)));
  if (!client) return { ok: false, message: t("Choose a client.") };
  const kind = str(fd, "kind") as (typeof KINDS)[number];
  const title = str(fd, "title", 200);
  if (!KINDS.includes(kind) || !title) return { ok: false, message: t("Add a short title for what needs approving.") };
  const rawAmount = str(fd, "amount").replace(/,/g, "");
  const amount = rawAmount ? Number(rawAmount) : null;
  if (amount != null && !(Number.isFinite(amount) && amount >= 0)) return { ok: false, message: t("The amount must be a number.") };
  const link = str(fd, "link", 500);
  if (link && !/^https:\/\/\S+$/.test(link)) return { ok: false, message: t("Links must start with https://.") };
  await getDb().insert(approvals).values({ orgId: s.orgId, clientId, kind, title, details: str(fd, "details"), amount, link: link || null, createdBy: s.userId });
  revalidatePath(await clientPath(clientId));
  return { ok: true, message: t("Sent. Your client sees it next time they open their dashboard.") };
}

export async function decideApproval(fd: FormData) {
  const s = await requireSession();
  const id = Number(fd.get("id"));
  const decision = String(fd.get("decision"));
  if (decision !== "approved" && decision !== "rejected") return;
  const db = getDb();
  const [a] = await db.select().from(approvals).where(and(eq(approvals.id, id), eq(approvals.orgId, s.orgId), eq(approvals.status, "pending")));
  // Only the client it was sent to decides (an agency admin can't approve on their behalf).
  if (!a || s.role !== "client" || s.clientId !== a.clientId) return;
  await db.update(approvals).set({ status: decision, comment: str(fd, "comment", 1000) || null, decidedBy: s.userId, decidedAt: new Date() }).where(eq(approvals.id, a.id));
  revalidatePath(await clientPath(a.clientId));
}

export async function withdrawApproval(fd: FormData) {
  const s = await requireAdmin();
  const db = getDb();
  const [a] = await db.select().from(approvals).where(and(eq(approvals.id, Number(fd.get("id"))), eq(approvals.orgId, s.orgId), eq(approvals.status, "pending")));
  if (!a) return;
  await db.update(approvals).set({ status: "withdrawn", decidedAt: new Date() }).where(eq(approvals.id, a.id));
  revalidatePath(await clientPath(a.clientId));
}
