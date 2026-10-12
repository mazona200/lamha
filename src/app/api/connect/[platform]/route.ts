import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { loadSecrets } from "@/lib/connections";
import { PLATFORMS, type Platform } from "@/lib/db";
import { connectors } from "@/lib/platforms";

// Starts the OAuth flow: send the admin to the platform to approve access.
export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const session = await getSession();
  if (session?.role !== "admin") return NextResponse.redirect(new URL("/login", req.url));
  const { platform } = await params;
  if (!(PLATFORMS as readonly string[]).includes(platform)) return new NextResponse("Unknown platform", { status: 404 });
  const connector = connectors[platform as Platform];
  if (!connector.oauth) return new NextResponse("This platform doesn't use sign-in", { status: 400 });

  const state = randomBytes(16).toString("hex");
  const redirectUri = `${req.nextUrl.origin}/api/connect/${platform}/callback`;
  const res = NextResponse.redirect(connector.oauth.authorizeUrl(await loadSecrets(platform as Platform), redirectUri, state));
  res.cookies.set(`oauth_${platform}`, state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
