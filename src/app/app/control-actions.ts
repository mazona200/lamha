"use server";

// Pause / resume from the dashboard. Staff only; the target is re-checked
// against the caller's own workspace inside changeStatus, and every attempt is
// logged there.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { changeStatus } from "@/lib/controls";
import { ACTION_KINDS, type ActionKind } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import type { Result } from "./actions";

export async function setStatusAction(_prev: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const kind = String(fd.get("kind") ?? "");
  const to = String(fd.get("to") ?? "");
  const accountId = String(fd.get("accountId") ?? "");
  const targetId = String(fd.get("targetId") ?? "");
  if (!(ACTION_KINDS as readonly string[]).includes(kind) || (to !== "paused" && to !== "active") || !accountId || !targetId) {
    return { ok: false, message: t("That request wasn’t valid.") };
  }
  const out = await changeStatus(s, { accountId, kind: kind as ActionKind, targetId, to });
  revalidatePath("/app/controls");
  revalidatePath("/app/creatives");
  revalidatePath("/app/clients/[slug]/creatives", "page");
  return { ok: out.ok, message: t(out.message) };
}
