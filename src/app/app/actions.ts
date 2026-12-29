"use server";

// Every action re-reads the session and scopes writes to session.orgId, so a
// crafted form can never touch another workspace's rows.
import { and, eq, inArray, isNull } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageLogin, getOrg, requireAdmin, requireSession, setLangCookie, startSession } from "@/lib/auth";
import { isLang, type T } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { isHex, LOGO_MAX_BYTES, LOGO_TYPES, sanitizeStyle, STYLE_KEYS, THEMES, type Theme } from "@/lib/branding";
import { SITE, CURRENCIES, TIMEZONES } from "@/lib/config";
import { buildDigest } from "@/lib/digest";
import { sendEmail } from "@/lib/email";
import { getConnection, removeConnection } from "@/lib/connections";
import { ownClient } from "@/lib/clients";
import { hashPassword, randomPassword, verifyPassword } from "@/lib/crypto";
import { adAccounts, alertActions, clients, connections, getDb, invoices, notes, orgs, PLATFORMS, users, type InvoiceLine, type Platform } from "@/lib/db";
import { draftMonth, invoiceTotals } from "@/lib/invoices";
import { addManualEntry, deleteManualEntry, importCsv, validate, type ManualInput } from "@/lib/manual";
import { sanitizeLayout, sanitizePersonal, RESULT_TYPES } from "@/lib/layout";
import { sameName, slugify } from "@/lib/matching";
import { packageFromForm } from "@/lib/plans";
import { SESSION_COOKIE } from "@/lib/session";
import { reconvertOrg, runOrgSync } from "@/lib/sync";

export type Result = { ok: boolean; message: string; email?: string; password?: string; details?: string[] };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// Messages from lib code (manual entries, CSV import, email) arrive in English,
// some with values built in; match those to templates so each can be translated.
function tr(t: T, msg: string): string {
  let m = /^Row (\d+): ([\s\S]*)$/.exec(msg);
  if (m) return t("Row {n}: {problem}", { n: m[1], problem: tr(t, m[2]) });
  m = /^(\w+) must be a positive number\.$/.exec(msg);
  if (m) return t("{field} must be a positive number.", { field: t(m[1]) });
  m = /^Email provider said (\d+)\.$/.exec(msg);
  if (m) return t("Email provider said {status}.", { status: m[1] });
  return t(msg);
}

// Style fields arrive as style.<key>; empty means "use the default".
function styleFrom(fd: FormData) {
  const raw: Record<string, string> = {};
  for (const k of STYLE_KEYS) {
    const v = str(fd, `style.${k}`);
    if (v) raw[k] = v;
  }
  return sanitizeStyle(raw);
}

// ---------- connections & sync ----------

export async function disconnect(fd: FormData) {
  const s = await requireAdmin();
  await removeConnection(s.orgId, Number(fd.get("id")));
  revalidatePath("/app/connections");
}

// Which client a login belongs to. Its ad accounts without a client go to them;
// accounts that already have one stay put.
export async function setConnectionClient(fd: FormData) {
  const s = await requireAdmin();
  const db = getDb();
  const conn = await getConnection(s.orgId, Number(fd.get("id")));
  if (!conn) return;
  const clientId = await ownClient(s.orgId, str(fd, "clientId"));
  await db.update(connections).set({ clientId }).where(eq(connections.id, conn.id));
  if (clientId != null) await db.update(adAccounts).set({ clientId }).where(and(eq(adAccounts.orgId, s.orgId), eq(adAccounts.connectionId, conn.id), isNull(adAccounts.clientId)));
  revalidatePath("/app/connections");
}

export async function syncNow() {
  const s = await requireAdmin();
  await runOrgSync(s.orgId, "manual");
  redirect("/app/sync");
}

// ---------- clients & accounts ----------

export async function createClient(fd: FormData) {
  const s = await requireAdmin();
  const name = str(fd, "name");
  if (!name) return;
  const db = getDb();
  let slug = slugify(name);
  const [taken] = await db.select().from(clients).where(and(eq(clients.orgId, s.orgId), eq(clients.slug, slug)));
  if (taken) slug = `${slug}-${Date.now().toString(36)}`;
  const rt = str(fd, "resultType");
  const resultType = RESULT_TYPES.some((r) => r.key === rt) ? (rt as (typeof RESULT_TYPES)[number]["key"]) : "all";
  await db.insert(clients).values({ orgId: s.orgId, name, slug, matchKeywords: str(fd, "keywords"), resultType });
  revalidatePath("/app/team");
}

export async function updateClient(fd: FormData) {
  const s = await requireAdmin();
  const name = str(fd, "name");
  if (!name) return;
  const rt = str(fd, "resultType");
  const resultType = RESULT_TYPES.some((r) => r.key === rt) ? (rt as (typeof RESULT_TYPES)[number]["key"]) : "all";
  await getDb()
    .update(clients)
    .set({ name, matchKeywords: str(fd, "keywords"), resultType })
    .where(and(eq(clients.id, Number(fd.get("id"))), eq(clients.orgId, s.orgId)));
  revalidatePath("/app/team");
}

export async function deleteClient(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const db = getDb();
  const mine = and(eq(clients.id, Number(fd.get("id"))), eq(clients.orgId, s.orgId));
  const [c] = await db.select({ name: clients.name }).from(clients).where(mine);
  if (!c) return { ok: false, message: t("Client not found.") };
  if (!sameName(str(fd, "confirm"), c.name)) return { ok: false, message: t("Type “{name}” exactly to confirm.", { name: c.name }) };
  // Ad accounts and invoices are kept without a client. Cascades remove the
  // client's logins, stores, notes, hand-entered numbers, approvals and catches.
  await db.delete(clients).where(mine);
  revalidatePath("/app/team");
  return { ok: true, message: t("Client deleted.") };
}

// Give ad accounts to clients (null: no client), several at once.
export async function moveAccounts(moves: { id: string; clientId: number | null }[]): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const db = getDb();
  const list = Array.isArray(moves) ? moves.slice(0, 1000) : [];
  const to = new Map<number | null, string[]>();
  for (const m of list) {
    const c = m?.clientId === null ? null : Number(m?.clientId);
    if (typeof m?.id !== "string" || (c !== null && !Number.isInteger(c))) return { ok: false, message: t("That didn’t save. Try again.") };
    to.set(c, [...(to.get(c) ?? []), m.id]);
  }
  const ids = [...to.keys()].filter((c): c is number => c !== null);
  if (ids.length) {
    const mine = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.orgId, s.orgId), inArray(clients.id, ids)));
    if (mine.length !== ids.length) return { ok: false, message: t("That client no longer exists. Reload the page.") };
  }
  for (const [clientId, accounts] of to) {
    await db.update(adAccounts).set({ clientId }).where(and(eq(adAccounts.orgId, s.orgId), inArray(adAccounts.id, accounts)));
  }
  revalidatePath("/app/team");
  return { ok: true, message: "" };
}

// ---------- logins ----------

export async function createLogin(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name") || email;
  const role = fd.get("role") === "admin" ? "admin" : "client";
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: t("Enter a valid email.") };
  const db = getDb();
  let clientId: number | null = null;
  if (role === "client") {
    const [c] = await db.select().from(clients).where(and(eq(clients.id, Number(fd.get("clientId"))), eq(clients.orgId, s.orgId)));
    if (!c) return { ok: false, message: t("Pick which client this login can see.") };
    clientId = c.id;
  }
  const [exists] = await db.select().from(users).where(eq(users.email, email));
  if (exists) return { ok: false, message: t("That email already has a login.") };
  const password = randomPassword();
  await db.insert(users).values({ orgId: s.orgId, email, name, role, clientId, passwordHash: await hashPassword(password) });
  revalidatePath("/app/team");
  return { ok: true, message: t("Login created. Share these details — the password won't be shown again."), email, password };
}

export async function resetPassword(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const db = getDb();
  const [u] = await db.select().from(users).where(and(eq(users.id, Number(fd.get("id"))), eq(users.orgId, s.orgId)));
  if (!u) return { ok: false, message: t("Login not found.") };
  if (!canManageLogin(s, u)) return { ok: false, message: t("Only the workspace owner can manage team members.") };
  const password = randomPassword();
  await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, u.id));
  return { ok: true, message: t("New password set. It won't be shown again."), email: u.email, password };
}

export async function deleteLogin(fd: FormData) {
  const s = await requireAdmin();
  const id = Number(fd.get("id"));
  if (id === s.userId) return;
  const db = getDb();
  const [u] = await db.select().from(users).where(and(eq(users.id, id), eq(users.orgId, s.orgId)));
  if (!u || u.role === "owner" || !canManageLogin(s, u)) return; // the owner can't be removed
  await db.delete(users).where(eq(users.id, u.id));
  revalidatePath("/app/team");
}

// ---------- needs attention: assign / done / reopen ----------
async function logAlert(fd: FormData, action: "assign" | "done" | "reopen") {
  const s = await requireAdmin();
  const key = str(fd, "key").slice(0, 120);
  if (!key) return;
  let assigneeId: number | null = null;
  if (action === "assign") {
    const id = Number(fd.get("assigneeId"));
    // Only people in this workspace can be assigned.
    const [u] = Number.isInteger(id) ? await getDb().select({ id: users.id }).from(users).where(and(eq(users.id, id), eq(users.orgId, s.orgId))) : [];
    if (!u) return;
    assigneeId = u.id;
  }
  await getDb().insert(alertActions).values({
    orgId: s.orgId,
    key,
    title: str(fd, "title").slice(0, 300) || key,
    client: str(fd, "client").slice(0, 120) || null,
    action,
    assigneeId,
    byUserId: s.userId,
  });
  revalidatePath("/app", "layout");
}
export async function assignAlert(fd: FormData) {
  await logAlert(fd, "assign");
}
export async function resolveAlert(fd: FormData) {
  await logAlert(fd, "done");
}
export async function reopenAlert(fd: FormData) {
  await logAlert(fd, "reopen");
}

// ---------- invoices ----------
export async function saveBilling(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const text = (k: string, max = 400) => str(fd, k).slice(0, max) || undefined;
  const tax = parseFloat(str(fd, "taxPercent"));
  const due = parseInt(str(fd, "dueDays"), 10);
  if (str(fd, "taxPercent") && (!Number.isFinite(tax) || tax < 0 || tax > 100)) return { ok: false, message: t("Tax must be between 0 and 100%.") };
  if (str(fd, "dueDays") && (!Number.isInteger(due) || due < 0 || due > 365)) return { ok: false, message: t("Payment terms: 0–365 days.") };
  const billing = {
    legalName: text("legalName", 160),
    address: text("address"),
    taxId: text("taxId", 80),
    bank: text("bank"),
    footer: text("footer"),
    taxPercent: Number.isFinite(tax) ? tax : undefined,
    dueDays: Number.isInteger(due) ? due : undefined,
  };
  await getDb().update(orgs).set({ billing }).where(eq(orgs.id, s.orgId));
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Billing details saved. New invoices use them.") };
}

export async function createMonthInvoices(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const ym = str(fd, "month");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return { ok: false, message: t("Pick a month.") };
  const made = await draftMonth(s.orgId, ym, t, await getLang());
  revalidatePath("/app/invoices");
  return made.length
    ? {
        ok: true,
        message:
          made.length === 1
            ? t("Created 1 draft invoice. Check them, then mark as sent.")
            : t("Created {n} draft invoices. Check them, then mark as sent.", { n: made.length }),
      }
    : { ok: false, message: t("Nothing new to invoice: every client with fees already has an invoice for that month, or no client has fees set.") };
}

async function myInvoice(orgId: number, id: unknown) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null;
  const [inv] = await getDb().select().from(invoices).where(and(eq(invoices.id, n), eq(invoices.orgId, orgId)));
  return inv ?? null;
}

export async function updateInvoice(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const inv = await myInvoice(s.orgId, fd.get("id"));
  if (!inv) return { ok: false, message: t("Invoice not found.") };
  if (inv.status !== "draft") return { ok: false, message: t("Only drafts can be edited. Mark it as draft first.") };
  const lines: InvoiceLine[] = [];
  for (let i = 0; i < 8; i++) {
    const label = str(fd, `label${i}`).slice(0, 200);
    const raw = str(fd, `amount${i}`).replace(/,/g, "");
    if (!label && !raw) continue;
    const amount = parseFloat(raw);
    if (!label || !Number.isFinite(amount)) return { ok: false, message: t("Line {n}: needs a description and an amount.", { n: i + 1 }) };
    lines.push({ label, amount });
  }
  if (!lines.length) return { ok: false, message: t("Add at least one line.") };
  const tax = parseFloat(str(fd, "taxPercent") || "0");
  if (!Number.isFinite(tax) || tax < 0 || tax > 100) return { ok: false, message: t("Tax must be between 0 and 100%.") };
  const due = str(fd, "dueAt");
  await getDb()
    .update(invoices)
    .set({ lines, taxPercent: tax, total: invoiceTotals(lines, tax).total, notes: str(fd, "notes").slice(0, 1000) || null, ...(/^\d{4}-\d{2}-\d{2}$/.test(due) ? { dueAt: due } : {}) })
    .where(eq(invoices.id, inv.id));
  revalidatePath(`/app/invoices/${inv.id}`);
  return { ok: true, message: t("Saved.") };
}

export async function setInvoiceStatus(fd: FormData) {
  const s = await requireAdmin();
  const inv = await myInvoice(s.orgId, fd.get("id"));
  const status = str(fd, "status");
  if (!inv || !["draft", "sent", "paid"].includes(status)) return;
  await getDb().update(invoices).set({ status: status as "draft" | "sent" | "paid" }).where(eq(invoices.id, inv.id));
  revalidatePath("/app/invoices", "layout");
}

export async function deleteInvoice(fd: FormData) {
  const s = await requireAdmin();
  const inv = await myInvoice(s.orgId, fd.get("id"));
  // Sent or paid invoices are records; only drafts can go.
  if (!inv || inv.status !== "draft") return;
  await getDb().delete(invoices).where(eq(invoices.id, inv.id));
  revalidatePath("/app/invoices");
  redirect("/app/invoices");
}

// ---------- language ----------
// A person's own language ("" = follow the workspace). Also sets the cookie
// the pages read, so the change shows straight away.
export async function setMyLanguage(fd: FormData) {
  const s = await requireSession();
  const v = str(fd, "lang");
  const lang = isLang(v) ? v : null;
  await getDb().update(users).set({ lang }).where(eq(users.id, s.userId));
  const org = await getOrg(s.orgId);
  setLangCookie(await cookies(), lang ?? org.lang);
  revalidatePath("/", "layout");
}

export async function setWorkspaceLanguage(fd: FormData) {
  const s = await requireAdmin();
  const v = str(fd, "lang");
  if (!isLang(v)) return;
  await getDb().update(orgs).set({ lang: v }).where(eq(orgs.id, s.orgId));
  const [me] = await getDb().select({ lang: users.lang }).from(users).where(eq(users.id, s.userId));
  if (!me?.lang) setLangCookie(await cookies(), v);
  revalidatePath("/", "layout");
}

// ---------- morning summary ----------
export async function saveDigest(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  const on = fd.get("digest") === "on";
  await getDb().update(users).set({ digest: on }).where(eq(users.id, s.userId));
  revalidatePath("/app/account");
  return { ok: true, message: on ? t("Morning summary on. It arrives after the daily sync (around 07:00).") : t("Morning summary off.") };
}

export async function sendTestDigest(_: Result | null): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  const [me] = await getDb().select().from(users).where(eq(users.id, s.userId));
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const d = await buildDigest({ orgId: s.orgId, name: me.name, clientIds: s.role === "client" && s.clientId != null ? [s.clientId] : undefined, origin, lang: await getLang() });
  const r = await sendEmail({ to: me.email, ...d });
  return r.sent
    ? { ok: true, message: t("Sent to {email}.", { email: me.email }) }
    : { ok: false, message: t("{error} Use “Preview” to see it meanwhile.", { error: tr(t, r.error ?? "") }) };
}

export async function changePassword(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  const next = str(fd, "next");
  if (next.length < 10) return { ok: false, message: t("Use at least 10 characters.") };
  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.id, s.userId));
  if (!u || !(await verifyPassword(str(fd, "current"), u.passwordHash))) return { ok: false, message: t("Current password is wrong.") };
  const [updated] = await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, s.userId)).returning();
  // Other devices are signed out; this one gets a fresh sign-in.
  if (updated) await startSession(updated);
  return { ok: true, message: t("Password changed.") };
}

// ---------- workspace ----------

export async function updateWorkspace(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const org = await getOrg(s.orgId);
  const name = str(fd, "name");
  const currency = str(fd, "currency");
  const timezone = str(fd, "timezone");
  if (!name) return { ok: false, message: t("Workspace name is required.") };
  if (!(CURRENCIES as readonly string[]).includes(currency)) return { ok: false, message: t("Pick a currency from the list.") };
  if (!(TIMEZONES as readonly string[]).includes(timezone)) return { ok: false, message: t("Pick a timezone from the list.") };
  await getDb().update(orgs).set({ name, currency, timezone }).where(eq(orgs.id, s.orgId));
  if (currency !== org.currency) await reconvertOrg(s.orgId, currency);
  revalidatePath("/app", "layout");
  return { ok: true, message: currency !== org.currency ? t("Saved. All amounts are now shown in {currency}.", { currency }) : t("Saved.") };
}

export async function saveDesign(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const color = str(fd, "brandColor").toLowerCase();
  const theme = str(fd, "theme") as Theme;
  if (color && !isHex(color)) return { ok: false, message: t("Colour must look like #5b4bf0.") };
  if (!(THEMES as readonly string[]).includes(theme)) return { ok: false, message: t("Pick a theme.") };
  const style = styleFrom(fd);
  const patch: { brandColor: string | null; theme: Theme; style: typeof style; logo?: string | null } = { brandColor: color || null, theme, style };
  const file = fd.get("logo");
  if (fd.get("removeLogo") === "on") patch.logo = null;
  else if (file instanceof File && file.size) {
    if (!LOGO_TYPES.includes(file.type)) return { ok: false, message: t("Logo must be PNG, JPG, WebP or SVG.") };
    if (file.size > LOGO_MAX_BYTES) return { ok: false, message: t("Logo must be under 300 KB.") };
    patch.logo = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }
  const db = getDb();
  await db.update(orgs).set(patch).where(eq(orgs.id, s.orgId));
  // A personal design (Your account) wins over the workspace's, so without this
  // the person who just picked a new template would keep seeing their old one.
  const [me] = await db.select({ design: users.design }).from(users).where(eq(users.id, s.userId));
  if (me?.design) await db.update(users).set({ design: null }).where(eq(users.id, s.userId));
  revalidatePath("/app", "layout");
  if (str(fd, "next") === "/app") redirect("/app");
  return {
    ok: true,
    message: me?.design
      ? t("Design saved. Your own design was switched back to this one; your team and client logins see it too.")
      : t("Design saved. Your team and client logins now see it."),
  };
}

export async function saveLayout(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  let raw: unknown;
  try {
    raw = JSON.parse(str(fd, "layout"));
  } catch {
    return { ok: false, message: t("Couldn't read that layout.") };
  }
  await getDb().update(orgs).set({ layout: sanitizeLayout(raw) }).where(eq(orgs.id, s.orgId));
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Workspace default saved. It applies to everyone who hasn’t customised their own view.") };
}

// Any signed-in person — including client logins — can arrange their own view.
export async function savePersonalLayout(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  let raw: unknown;
  try {
    raw = JSON.parse(str(fd, "layout"));
  } catch {
    return { ok: false, message: t("Couldn't read that layout.") };
  }
  const layout = sanitizePersonal(raw);
  if (!layout) return { ok: false, message: t("Couldn't read that layout.") };
  await getDb().update(users).set({ layout }).where(eq(users.id, s.userId));
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Saved — this is now your view. Nobody else’s changes.") };
}

// Agency sets what a client's page (and that client's logins) show by default.
export async function saveClientLayout(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  let raw: unknown;
  try {
    raw = JSON.parse(str(fd, "layout"));
  } catch {
    return { ok: false, message: t("Couldn't read that layout.") };
  }
  const layout = sanitizePersonal(raw);
  if (!layout) return { ok: false, message: t("Couldn't read that layout.") };
  const [c] = await getDb()
    .update(clients)
    .set({ layout })
    .where(and(eq(clients.id, Number(fd.get("clientId"))), eq(clients.orgId, s.orgId)))
    .returning();
  if (!c) return { ok: false, message: t("Client not found.") };
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Saved as {name}’s default. Their logins see it unless they’ve saved their own view.", { name: c.name }) };
}

export async function resetClientLayout(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  await getDb()
    .update(clients)
    .set({ layout: null })
    .where(and(eq(clients.id, Number(fd.get("clientId"))), eq(clients.orgId, s.orgId)));
  revalidatePath("/app", "layout");
  return { ok: true, message: t("This client now uses the workspace default.") };
}

export async function resetPersonalLayout(): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  await getDb().update(users).set({ layout: null }).where(eq(users.id, s.userId));
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Back to the workspace default. Reopen Customize to see it.") };
}

// Each person's own theme/accent; empty means "use the agency's design".
export async function savePersonalDesign(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  const theme = str(fd, "theme");
  const color = str(fd, "color").toLowerCase();
  if (theme && !(THEMES as readonly string[]).includes(theme)) return { ok: false, message: t("Pick a theme.") };
  if (color && !isHex(color)) return { ok: false, message: t("Colour must look like #5b4bf0.") };
  const style = styleFrom(fd);
  const design = theme || color || Object.keys(style).length ? { theme: (theme || null) as Theme | null, color: color || null, style } : null;
  await getDb().update(users).set({ design }).where(eq(users.id, s.userId));
  revalidatePath("/app", "layout");
  return { ok: true, message: design ? t("Saved — this is your design. Nobody else’s changes.") : t("Back to the agency’s design.") };
}

export async function deleteWorkspace(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireSession();
  const t = await getT();
  if (s.role !== "owner") return { ok: false, message: t("Only the workspace owner can delete it.") };
  const org = await getOrg(s.orgId);
  if (str(fd, "confirm") !== org.name) return { ok: false, message: t("Type “{name}” exactly to confirm.", { name: org.name }) };
  // Cascades remove every client, account, number, connection token and login.
  await getDb().delete(orgs).where(eq(orgs.id, s.orgId));
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/?deleted=1");
}

// ---------- package ----------

export async function savePlan(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  if (SITE.isPrivate) return { ok: false, message: t("Packages aren’t used on this site.") };
  const pkg = packageFromForm(fd);
  if (!pkg) return { ok: false, message: t("Pick at least one platform.") };
  await getDb().update(orgs).set({ plan: "custom", package: pkg }).where(eq(orgs.id, s.orgId));
  revalidatePath("/app/settings");
  return { ok: true, message: t("Package saved.") };
}

// ---------- manual data ----------

function manualInput(fd: FormData): ManualInput {
  const n = (k: string) => {
    const v = parseFloat(str(fd, k).replace(/,/g, ""));
    return Number.isFinite(v) ? v : 0;
  };
  const start = str(fd, "startDate");
  return {
    clientId: Number(fd.get("clientId")),
    channel: str(fd, "channel"),
    campaign: str(fd, "campaign"),
    startDate: start,
    endDate: str(fd, "endDate") || start,
    currency: str(fd, "currency").toUpperCase(),
    spend: n("spend"),
    impressions: Math.round(n("impressions")),
    clicks: Math.round(n("clicks")),
    leads: n("leads"),
    purchases: n("purchases"),
    messages: n("messages"),
    revenue: n("revenue"),
    note: str(fd, "note"),
  };
}

export async function addManual(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const input = manualInput(fd);
  const problem = validate(input);
  if (problem) return { ok: false, message: tr(t, problem) };
  try {
    await addManualEntry(s.orgId, s.userId, input);
  } catch (e: any) {
    return { ok: false, message: tr(t, e.message) };
  }
  revalidatePath("/app/manual");
  return { ok: true, message: t("Added. It's included in every report straight away.") };
}

export async function removeManual(fd: FormData) {
  const s = await requireAdmin();
  await deleteManualEntry(s.orgId, Number(fd.get("id")));
  revalidatePath("/app/manual");
}

export async function importManualCsv(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const org = await getOrg(s.orgId);
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, message: t("Choose a CSV file first.") };
  if (file.size > 2_000_000) return { ok: false, message: t("That file is over 2 MB. Split it into smaller files.") };
  const { imported, errors } = await importCsv(s.orgId, s.userId, await file.text(), org.currency);
  revalidatePath("/app/manual");
  return {
    ok: imported > 0,
    message: errors.length
      ? imported === 1
        ? t("Imported 1 row, skipped {skipped}.", { skipped: errors.length })
        : t("Imported {n} rows, skipped {skipped}.", { n: imported, skipped: errors.length })
      : imported === 1
        ? t("Imported 1 row.")
        : t("Imported {n} rows.", { n: imported }),
    details: errors.slice(0, 10).map((e) => tr(t, e)),
  };
}

// ---------- notes on charts ----------

export async function addNote(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const date = str(fd, "date");
  const text = str(fd, "text").slice(0, 280);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: t("Pick a date.") };
  if (!text) return { ok: false, message: t("Write the note.") };
  let clientId: number | null = null;
  const raw = str(fd, "clientId");
  if (raw) {
    const [c] = await getDb().select().from(clients).where(and(eq(clients.id, Number(raw)), eq(clients.orgId, s.orgId)));
    if (!c) return { ok: false, message: t("Unknown client.") };
    clientId = c.id;
  }
  await getDb().insert(notes).values({ orgId: s.orgId, clientId, date, text, visibleToClient: fd.get("visibleToClient") === "on", createdBy: s.userId });
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Note added to the chart.") };
}

export async function deleteNote(fd: FormData) {
  const s = await requireAdmin();
  await getDb().delete(notes).where(and(eq(notes.id, Number(fd.get("id"))), eq(notes.orgId, s.orgId)));
  revalidatePath("/app", "layout");
}

// ---------- client money & contact ----------

// The Mixer: monthly budgets for the clients that were moved ("b<clientId>" = amount).
export async function saveBudgets(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const rows = [...fd.entries()].filter(([k]) => /^b\d+$/.test(k)).map(([k, v]) => ({ id: Number(k.slice(1)), budget: Number(v) }));
  if (!rows.length) return { ok: false, message: t("Nothing was changed.") };
  if (rows.some((r) => !Number.isFinite(r.budget) || r.budget < 0 || r.budget > 1e12)) return { ok: false, message: t("Use positive numbers only.") };
  const db = getDb();
  const saved = await Promise.all(
    rows.map((r) => db.update(clients).set({ monthlyBudget: r.budget || null }).where(and(eq(clients.id, r.id), eq(clients.orgId, s.orgId))).returning({ id: clients.id })),
  );
  const n = saved.filter((x) => x.length).length;
  if (!n) return { ok: false, message: t("Client not found.") };
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Saved {n} budgets.", { n }) };
}

export async function updateClientPlan(_: Result | null, fd: FormData): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const num = (k: string) => {
    const v = str(fd, k).replace(/,/g, "");
    if (!v) return null;
    const n = parseFloat(v);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };
  const monthlyBudget = num("monthlyBudget");
  const monthlyFee = num("monthlyFee");
  const feePercent = num("feePercent");
  const targetCpr = num("targetCpr");
  const targetRoas = num("targetRoas");
  if ([monthlyBudget, monthlyFee, feePercent, targetCpr, targetRoas].some((n) => Number.isNaN(n))) return { ok: false, message: t("Use positive numbers only.") };
  if (feePercent != null && feePercent > 100) return { ok: false, message: t("Fee percent can’t be over 100.") };
  const whatsapp = str(fd, "whatsapp").replace(/[^\d]/g, "") || null;
  if (whatsapp && (whatsapp.length < 8 || whatsapp.length > 15)) return { ok: false, message: t("WhatsApp number: digits with country code, e.g. 201001234567.") };
  const rt = str(fd, "resultType");
  const resultType = RESULT_TYPES.some((r) => r.key === rt) ? (rt as (typeof RESULT_TYPES)[number]["key"]) : undefined;
  const [c] = await getDb()
    .update(clients)
    .set({ monthlyBudget, monthlyFee, feePercent, targetCpr: targetCpr || null, targetRoas: targetRoas || null, whatsapp, ...(resultType ? { resultType } : {}) })
    .where(and(eq(clients.id, Number(fd.get("id"))), eq(clients.orgId, s.orgId)))
    .returning();
  if (!c) return { ok: false, message: t("Client not found.") };
  revalidatePath("/app", "layout");
  return { ok: true, message: t("Saved {name}’s settings.", { name: c.name }) };
}
