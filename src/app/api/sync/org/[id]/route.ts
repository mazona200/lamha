import { NextResponse, type NextRequest } from "next/server";
import { sendDigests } from "@/lib/digest";
import { runOrgSync } from "@/lib/sync";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// One workspace's sync: the daily cron fan-out, or ?mode=refresh for the
// light background refresh of today and yesterday (lib/autoRefresh.ts).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  if (req.nextUrl.searchParams.get("mode") === "refresh") return NextResponse.json(await runOrgSync(id, "auto", { refreshDays: 1 }));
  const result = await runOrgSync(id, "cron");
  // Morning summaries go out once the day's numbers are in. Links use the
  // public address, not the deployment URL the cron happens to call.
  const site = process.env.APP_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : req.nextUrl.origin);
  const digests = await sendDigests(id, site);
  return NextResponse.json({ ...result, digests });
}
