"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireSession } from "@/lib/auth";
import { loadSecrets, saveSecrets } from "@/lib/connections";
import { hashPassword, randomPassword, verifyPassword } from "@/lib/crypto";
import { adAccounts, clients, connections, getDb, PLATFORMS, users, type Platform } from "@/lib/db";
import { slugify } from "@/lib/matching";
import { connectors } from "@/lib/platforms";
import { runSync } from "@/lib/sync";

function platformOf(fd: FormData): Platform {
  const p = String(fd.get("platform"));
  if (!(PLATFORMS as readonly string[]).includes(p)) throw new Error("Unknown platform");
  return p as Platform;
}

// ---------- connections ----------

export async function saveSetup(fd: FormData) {
  await requireAdmin();
  const platform = platformOf(fd);
  const connector = connectors[platform];
  const secrets = await loadSecrets(platform);
  for (const f of connector.setupFields) {
    const v = String(fd.get(f.key) ?? "").trim();
    // A blank secret field means "keep what's saved".
    if (v) secrets[f.key] = v;
  }

  if (!connector.oauth) {
    // Token-based (Meta): check it works before saving it as connected.
    let target: string;
    try {
      const accounts = await connector.listAccounts(secrets);
      await saveSecrets(platform, secrets, "connected");
      target = `/admin/connections?ok=${platform}&n=${accounts.length}`;
    } catch (e: any) {
      await saveSecrets(platform, secrets, "error", String(e.message));
      target = `/admin/connections?err=${platform}`;
    }
    redirect(target);
  }
  await saveSecrets(platform, secrets, connector.isReady(secrets) ? "connected" : "needs_auth");
  redirect(`/admin/connections?saved=${platform}`);
}

export async function disconnect(fd: FormData) {
  await requireAdmin();
  await getDb().delete(connections).where(eq(connections.platform, platformOf(fd)));
  revalidatePath("/admin/connections");
}

export async function syncNow() {
  await requireAdmin();
  await runSync("manual");
  redirect("/admin/sync");
}

// ---------- clients & accounts ----------

export async function createClient(fd: FormData) {
  await requireAdmin();
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return;
  const db = getDb();
  let slug = slugify(name);
  const [taken] = await db.select().from(clients).where(eq(clients.slug, slug));
  if (taken) slug = `${slug}-${Date.now().toString(36)}`;
  await db.insert(clients).values({ name, slug, matchKeywords: String(fd.get("keywords") ?? "").trim() });
  revalidatePath("/admin/clients");
}

export async function updateClient(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return;
  await getDb()
    .update(clients)
    .set({ name, matchKeywords: String(fd.get("keywords") ?? "").trim() })
    .where(eq(clients.id, id));
  revalidatePath("/admin/clients");
}

export async function deleteClient(fd: FormData) {
  await requireAdmin();
  // Accounts become unassigned (their data is kept); client logins are removed.
  await getDb().delete(clients).where(eq(clients.id, Number(fd.get("id"))));
  revalidatePath("/admin/clients");
}

export async function assignAccount(fd: FormData) {
  await requireAdmin();
  const raw = String(fd.get("clientId") ?? "");
  await getDb()
    .update(adAccounts)
    .set({ clientId: raw ? Number(raw) : null })
    .where(eq(adAccounts.id, String(fd.get("accountId"))));
  revalidatePath("/admin/clients");
}

// ---------- logins ----------

export type LoginResult = { ok: boolean; message: string; email?: string; password?: string };

export async function createLogin(_: LoginResult | null, fd: FormData): Promise<LoginResult> {
  await requireAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim() || email;
  const role = fd.get("role") === "admin" ? "admin" : "client";
  const clientId = role === "client" ? Number(fd.get("clientId")) || null : null;
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Enter a valid email." };
  if (role === "client" && !clientId) return { ok: false, message: "Pick which client this login can see." };
  const db = getDb();
  const [exists] = await db.select().from(users).where(eq(users.email, email));
  if (exists) return { ok: false, message: "A login with that email already exists." };
  const password = randomPassword();
  await db.insert(users).values({ email, name, role, clientId, passwordHash: await hashPassword(password) });
  revalidatePath("/admin/clients");
  return { ok: true, message: "Login created. Send these details to them — the password won't be shown again.", email, password };
}

export async function resetPassword(_: LoginResult | null, fd: FormData): Promise<LoginResult> {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const password = randomPassword();
  const [u] = await getDb().update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, id)).returning();
  return { ok: true, message: "New password set. It won't be shown again.", email: u?.email, password };
}

export async function deleteLogin(fd: FormData) {
  const s = await requireAdmin();
  const id = Number(fd.get("id"));
  if (id === s.userId) return; // can't remove yourself
  await getDb().delete(users).where(eq(users.id, id));
  revalidatePath("/admin/clients");
}

// ---------- own account ----------

export async function changePassword(_: LoginResult | null, fd: FormData): Promise<LoginResult> {
  const s = await requireSession();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < 10) return { ok: false, message: "Use at least 10 characters." };
  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.id, s.userId));
  if (!u || !(await verifyPassword(current, u.passwordHash))) return { ok: false, message: "Current password is wrong." };
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, s.userId));
  return { ok: true, message: "Password changed." };
}
