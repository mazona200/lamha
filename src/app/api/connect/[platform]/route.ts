import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { getConnection, readSecrets } from "@/lib/connections";
import { PLATFORMS, type Platform } from "@/lib/db";
import { connectors } from "@/lib/platforms";
import { appConfigured } from "@/lib/platforms/types";

// Starts the OAuth flow: send the admin to the platform to approve access.
export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const session = await getSession();
  if (!session || session.role === "client") return NextResponse.redirect(new URL("/login", req.url));
  const { platform } = await params;
  if (!(PLATFORMS as readonly string[]).includes(platform)) return new NextResponse("Unknown platform", { status: 404 });
  const connector = connectors[platform as Platform];
  if (!appConfigured(connector)) return NextResponse.redirect(new URL(`/app/connections?err=${platform}`, req.url));

  const state = randomBytes(16).toString("hex");
  const redirectUri = `${req.nextUrl.origin}/api/connect/${platform}/callback`;
  // Amazon signs advertisers in on their regional site; remember which for the callback.
  // Reconnecting keeps the region that login already uses.
  const existing = Number(req.nextUrl.searchParams.get("id")) || null;
  const saved = existing && connector.regions ? await getConnection(session.orgId, existing).then((c) => (c ? String(readSecrets(c).region ?? "") : "")).catch(() => "") : "";
  const asked = req.nextUrl.searchParams.get("region") ?? saved;
  const region = connector.regions?.some((r) => r.key === asked) ? asked : connector.regions?.[0]?.key ?? "";
  // Reconnecting one login (?id=) or adding one, maybe for a single client (?client=).
  // Both are checked against this workspace when the platform sends them back.
  const digits = (k: string) => (/^\d{1,9}$/.test(req.nextUrl.searchParams.get(k) ?? "") ? req.nextUrl.searchParams.get(k) : "");
  const res = NextResponse.redirect(connector.oauth.authorizeUrl(redirectUri, state, { region }));
  // Bind the state to this workspace so a callback can't land in another one.
  res.cookies.set(`oauth_${platform}`, `${state}.${session.orgId}.${region}.${digits("id")}.${digits("client")}`, {
    httpOnly: true,
    secure: req.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
