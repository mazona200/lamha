import { asc } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { connections, getDb, stores } from "@/lib/db";
import { refreshFxRates } from "@/lib/fx";
import { siteUrl } from "@/lib/site";
import { clearOldAttempts } from "@/lib/throttle";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Called daily by Vercel Cron (see vercel.ts). Refreshes exchange rates, then
// fans out: each workspace syncs in its own function invocation with its own
// 300s budget, so the number of agencies doesn't hit a single timeout.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  let fx = "ok";
  try {
    await refreshFxRates();
  } catch (e: any) {
    fx = e.message;
  }

  // Workspaces with an ad platform or an online store connected.
  const db = getDb();
  const [withAds, withStores] = await Promise.all([
    db.selectDistinct({ orgId: connections.orgId }).from(connections).orderBy(asc(connections.orgId)),
    db.selectDistinct({ orgId: stores.orgId }).from(stores),
  ]);
  const orgIds = [...new Set([...withAds, ...withStores].map((x) => x.orgId))].sort((a, b) => a - b);

  await clearOldAttempts().catch(() => {});

  // `redirect: "manual"` so a login wall counts as a failure, not a success.
  const origin = siteUrl(req.nextUrl.origin);
  const results = await Promise.allSettled(
    orgIds.map((id) =>
      fetch(`${origin}/api/sync/org/${id}`, { method: "POST", redirect: "manual", headers: { authorization: `Bearer ${secret}` } }).then((r) => r.status),
    ),
  );
  const ok = results.filter((r) => r.status === "fulfilled" && r.value === 200).length;
  if (ok < orgIds.length) console.error(`Daily sync: ${orgIds.length - ok} of ${orgIds.length} workspaces failed`, results.map((r) => (r.status === "fulfilled" ? r.value : String(r.reason))));
  // A failed status makes the run show up as failed in Vercel.
  return NextResponse.json({ fx, orgs: orgIds.length, ok, at: new Date().toISOString() }, { status: ok < orgIds.length ? 500 : 200 });
}
