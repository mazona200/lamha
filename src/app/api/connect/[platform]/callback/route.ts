import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { ownClient } from "@/lib/clients";
import { addConnection, matchLogin, saveAccounts, saveSecrets } from "@/lib/connections";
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
  const [state, orgId, region, askedId, clientParam] = (req.cookies.get(`oauth_${p}`)?.value ?? "").split(".");
  if (!state || sp.get("state") !== state || Number(orgId) !== session.orgId) return back(`err=${p}`);

  try {
    if (sp.get("error")) throw new Error(sp.get("error_description") ?? sp.get("error") ?? "Access was not granted");
    const q = new URLSearchParams(sp);
    if (region) q.set("_region", region);
    const tokens = await connector.oauth.exchange(q, `${req.nextUrl.origin}/api/connect/${p}/callback`);
    // Confirm the new access actually works before calling it connected.
    const ready = connector.prepare ? await connector.prepare(tokens) : tokens;
    const accounts = await connector.listAccounts(ready);
    const asked = askedId ? Number(askedId) : null;
    const same = await matchLogin(session.orgId, p, accounts, asked);
    const conn = same ?? (await addConnection(session.orgId, p, ready, await ownClient(session.orgId, clientParam)));
    if (same) await saveSecrets(same.id, ready);
    await saveAccounts(conn, accounts);
    // Clicked Reconnect but signed in as someone else: say it was added, not swapped.
    return back(`connected=${p}&n=${accounts.length}${asked && !same ? "&separate=1" : ""}`);
  } catch (e: any) {
    // Cancelled or failed: every saved login stays as it was. The reason goes in
    // a short-lived cookie, not the address, so a link can't put words on the page.
    const res = back(`err=${p}`);
    res.cookies.set("connect_error", String(e?.message ?? e).slice(0, 300), { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/app/connections", maxAge: 60 });
    return res;
  }
}
