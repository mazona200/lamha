import { asc } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { connections, getDb } from "@/lib/db";
import { refreshFxRates } from "@/lib/fx";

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

  const orgIds = await getDb()
    .selectDistinct({ orgId: connections.orgId })
    .from(connections)
    .orderBy(asc(connections.orgId))
    .then((r) => r.map((x) => x.orgId));

  const results = await Promise.allSettled(
    orgIds.map((id) =>
      fetch(`${req.nextUrl.origin}/api/sync/org/${id}`, { method: "POST", headers: { authorization: `Bearer ${secret}` } }).then((r) => r.status),
    ),
  );
  return NextResponse.json({
    fx,
    orgs: orgIds.length,
    ok: results.filter((r) => r.status === "fulfilled" && r.value === 200).length,
    at: new Date().toISOString(),
  });
}
