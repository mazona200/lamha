import { NextResponse, type NextRequest } from "next/server";
import { runOrgSync } from "@/lib/sync";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// One workspace's daily sync; called by the cron fan-out only.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const result = await runOrgSync(id, "cron");
  return NextResponse.json(result);
}
