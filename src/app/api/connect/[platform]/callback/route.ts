import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { loadSecrets, saveSecrets } from "@/lib/connections";
import { PLATFORMS, type Platform } from "@/lib/db";
import { connectors } from "@/lib/platforms";

export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const session = await getSession();
  if (session?.role !== "admin") return NextResponse.redirect(new URL("/login", req.url));
  const { platform } = await params;
  if (!(PLATFORMS as readonly string[]).includes(platform)) return new NextResponse("Unknown platform", { status: 404 });
  const p = platform as Platform;
  const connector = connectors[p];
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/admin/connections?${q}#${p}`, req.url));
    res.cookies.delete(`oauth_${p}`);
    return res;
  };

  const sp = req.nextUrl.searchParams;
  const expected = req.cookies.get(`oauth_${p}`)?.value;
  if (!connector.oauth || !expected || sp.get("state") !== expected) return back(`err=${p}`);

  const secrets = await loadSecrets(p);
  try {
    if (sp.get("error")) throw new Error(sp.get("error_description") ?? sp.get("error") ?? "Access was not granted");
    const tokens = await connector.oauth.exchange(secrets, sp, `${req.nextUrl.origin}/api/connect/${p}/callback`);
    const merged = { ...secrets, ...tokens };
    // Confirm the new access actually works before calling it connected.
    const ready = connector.prepare ? await connector.prepare(merged) : merged;
    const accounts = await connector.listAccounts(ready);
    await saveSecrets(p, ready, "connected");
    return back(`connected=${p}&n=${accounts.length}`);
  } catch (e: any) {
    await saveSecrets(p, secrets, "error", `Sign-in failed: ${e.message}`);
    return back(`err=${p}`);
  }
}
