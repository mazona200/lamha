import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { loadSecrets, saveSecrets } from "@/lib/connections";
import { PLATFORMS, type Platform } from "@/lib/db";
import { connectors } from "@/lib/platforms";

export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const session = await getSession();
  if (!session || session.role === "client") return NextResponse.redirect(new URL("/login", req.url));
  const { platform } = await params;
  if (!(PLATFORMS as readonly string[]).includes(platform)) return new NextResponse("Unknown platform", { status: 404 });
  const p = platform as Platform;
  const connector = connectors[p];
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/app/connections?${q}#${p}`, req.url));
    res.cookies.delete(`oauth_${p}`);
    return res;
  };

  const sp = req.nextUrl.searchParams;
  const [state, orgId, region] = (req.cookies.get(`oauth_${p}`)?.value ?? "").split(".");
  if (!state || sp.get("state") !== state || Number(orgId) !== session.orgId) return back(`err=${p}`);

  try {
    if (sp.get("error")) throw new Error(sp.get("error_description") ?? sp.get("error") ?? "Access was not granted");
    const q = new URLSearchParams(sp);
    if (region) q.set("_region", region);
    const tokens = await connector.oauth.exchange(q, `${req.nextUrl.origin}/api/connect/${p}/callback`);
    // Confirm the new access actually works before calling it connected.
    const ready = connector.prepare ? await connector.prepare(tokens) : tokens;
    const accounts = await connector.listAccounts(ready);
    await saveSecrets(session.orgId, p, ready, "connected");
    return back(`connected=${p}&n=${accounts.length}`);
  } catch (e: any) {
    // Cancelled or failed while reconnecting: keep the login already saved.
    const saved = await loadSecrets(session.orgId, p).catch(() => ({}));
    if (connector.isReady(saved)) return back(`err=${p}&kept=1`);
    await saveSecrets(session.orgId, p, {}, "error", `Sign-in failed: ${String(e.message).slice(0, 300)}`);
    return back(`err=${p}`);
  }
}
