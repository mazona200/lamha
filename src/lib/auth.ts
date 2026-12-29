import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { passwordFingerprint } from "./crypto";
import { getDb, orgs, users } from "./db";
import { readSession, SESSION_COOKIE, sessionCookieOptions, signSession, type Session } from "./session";
import type { Lang } from "./i18n";
import { LANG_COOKIE } from "./i18n/server";

// Whether a signed cookie still matches the login behind it. Role, workspace
// and client come from the database, so a change applies straight away.
export function currentSession(cookie: Session, user: typeof users.$inferSelect | undefined): Session | null {
  if (!user || user.orgId !== cookie.orgId || cookie.pw !== passwordFingerprint(user.passwordHash)) return null;
  return { userId: user.id, orgId: user.orgId, role: user.role, clientId: user.clientId, name: user.name };
}

// Re-checked once per request: removing a login or changing its password ends
// its sessions, not just when the 30-day cookie runs out.
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const cookie = await readSession(jar.get(SESSION_COOKIE)?.value);
  if (!cookie) return null;
  const [user] = await getDb().select().from(users).where(eq(users.id, cookie.userId));
  return currentSession(cookie, user);
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

// Owners and admins run the workspace; client logins only see their client.
export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (s.role === "client") notFound();
  return s;
}

export function canSeeClient(s: Session, clientId: number) {
  return s.role !== "client" || s.clientId === clientId;
}

// Owners manage every login; team members manage client logins only. Otherwise
// a team member could reset the owner's password and take over the workspace.
export function canManageLogin(s: Session, target: { role: Session["role"] }) {
  return s.role === "owner" || (s.role === "admin" && target.role === "client");
}

export const getOrg = cache(async (orgId: number) => {
  const [org] = await getDb().select().from(orgs).where(eq(orgs.id, orgId));
  if (!org) redirect("/login");
  return org;
});

export async function startSession(user: typeof users.$inferSelect) {
  const token = await signSession({
    userId: user.id,
    orgId: user.orgId,
    role: user.role,
    clientId: user.clientId,
    name: user.name,
    pw: passwordFingerprint(user.passwordHash),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions);
  // Interface language: the person's own choice, else the workspace's.
  const [org] = await getDb().select({ lang: orgs.lang }).from(orgs).where(eq(orgs.id, user.orgId));
  setLangCookie(jar, user.lang ?? org?.lang ?? "en");
}

export function setLangCookie(jar: Awaited<ReturnType<typeof cookies>>, lang: Lang) {
  jar.set(LANG_COOKIE, lang, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
}
