import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { readSession, SESSION_COOKIE, type Session } from "./session";

export async function getSession() {
  const jar = await cookies();
  return readSession(jar.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (s.role !== "admin") notFound();
  return s;
}

export function canSeeClient(s: Session, clientId: number) {
  return s.role === "admin" || s.clientId === clientId;
}
