import "server-only";
import { createHash } from "node:crypto";
import { and, count, eq, gt, inArray, lt } from "drizzle-orm";
import { headers } from "next/headers";
import { authAttempts, getDb } from "./db";

// Limits password guessing and mass sign-ups. Keys are hashed, so no emails or
// IP addresses are stored.
export type Limit = { key: string; max: number; minutes: number };

const hash = (s: string) => createHash("sha256").update(`${process.env.APP_SECRET ?? ""}:${s}`).digest("hex").slice(0, 40);

export async function callerIp() {
  // Vercel sets this itself; a visitor can't forge it.
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

// One person mistyping is stopped at 5 for their own connection only, so a
// stranger can't lock someone out by guessing from elsewhere. The last limit is
// a high ceiling on guesses at one email from many connections.
export const loginLimits = (email: string, ip: string): Limit[] => [
  { key: `login:${email}:${ip}`, max: 5, minutes: 15 },
  { key: `login-ip:${ip}`, max: 30, minutes: 15 },
  { key: `login-email:${email}`, max: 100, minutes: 60 },
];
export const signupLimits = (ip: string): Limit[] => [{ key: `signup:${ip}`, max: 5, minutes: 60 }];

type Db = Pick<ReturnType<typeof getDb>, "select" | "insert" | "delete">;

// Records this attempt and says whether it may go ahead. The attempt is counted
// before the check, so a burst of parallel requests can't slip through. Refused
// attempts are taken back out: hammering during a lockout doesn't lengthen it.
export async function takeAttempt(limits: Limit[], db: Db = getDb()): Promise<{ ok: boolean; done: () => Promise<void> }> {
  const rows = await db.insert(authAttempts).values(limits.map((l) => ({ key: hash(l.key) }))).returning({ id: authAttempts.id });
  const counts = await Promise.all(
    limits.map(async (l) => {
      const [r] = await db.select({ n: count() }).from(authAttempts).where(and(eq(authAttempts.key, hash(l.key)), gt(authAttempts.at, new Date(Date.now() - l.minutes * 60_000))));
      return r.n;
    }),
  );
  const ids = rows.map((r) => r.id);
  const undo = async () => {
    await db.delete(authAttempts).where(inArray(authAttempts.id, ids));
  };
  const ok = counts.every((n, i) => n <= limits[i].max);
  if (!ok) await undo();
  return {
    ok,
    // The password was right: forget this person's earlier typos and this attempt.
    done: async () => {
      await undo();
      await db.delete(authAttempts).where(eq(authAttempts.key, hash(limits[0].key)));
    },
  };
}

export async function clearOldAttempts(db: Db = getDb()) {
  await db.delete(authAttempts).where(lt(authAttempts.at, new Date(Date.now() - 24 * 3600_000)));
}
