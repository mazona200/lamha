import { NextResponse, type NextRequest } from "next/server";
import { runSync } from "@/lib/sync";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Called by Vercel Cron (see vercel.ts). Vercel sends CRON_SECRET as a bearer token.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await runSync("cron");
  return NextResponse.json(result);
}
