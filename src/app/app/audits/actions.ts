"use server";

import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Result } from "../actions";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES } from "@/lib/config";
import { audits, getDb, type AuditInputs } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const num = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(/,/g, "");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};
const PLATFORMS = ["Meta", "Google", "TikTok", "Snapchat", "Amazon", "Talabat", "Noon"];

export async function createAudit(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const org = await getOrg(s.orgId);
  const prospect = str(fd, "prospect");
  const spend = num(fd, "spend");
  const results = num(fd, "results");
  const revenue = num(fd, "revenue");
  const returnPct = num(fd, "returnRate");
  const resultType = str(fd, "resultType") as AuditInputs["resultType"];
  const currency = str(fd, "currency") || org.currency;
  if (!prospect) return { ok: false, message: t("Add the prospect's name.") };
  if (spend == null || !(spend > 0) || results == null || Number.isNaN(results)) return { ok: false, message: t("Monthly spend and results are required numbers.") };
  if (Number.isNaN(revenue) || Number.isNaN(returnPct) || (returnPct != null && returnPct > 100)) return { ok: false, message: t("Check the numbers: they must be positive, and the return rate between 0 and 100.") };
  if (!["purchases", "leads", "messages"].includes(resultType) || !(CURRENCIES as readonly string[]).includes(currency)) return { ok: false, message: t("Please fill in every field.") };
  const whatsapp = str(fd, "whatsapp").replace(/\D/g, "");
  const email = str(fd, "email");
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: t("Enter a valid email address.") };
  const platforms = fd.getAll("platforms").map(String).filter((p) => PLATFORMS.includes(p));

  const token = randomBytes(12).toString("base64url");
  await getDb().insert(audits).values({
    orgId: s.orgId,
    token,
    prospect,
    currency,
    inputs: { spend, results, resultType, revenue, returnRate: returnPct == null ? null : returnPct / 100, platforms },
    whatsapp: whatsapp || null,
    email: email || null,
    note: str(fd, "note", 1500),
    createdBy: s.userId,
  });
  revalidatePath("/app/audits");
  return { ok: true, message: t("Audit ready. Copy its link from the list below.") };
}

export async function deleteAudit(fd: FormData) {
  const s = await requireAdmin();
  await getDb().delete(audits).where(and(eq(audits.id, Number(fd.get("id"))), eq(audits.orgId, s.orgId)));
  revalidatePath("/app/audits");
}
