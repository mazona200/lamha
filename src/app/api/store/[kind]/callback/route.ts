import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { STORE_KINDS, type StoreKind } from "@/lib/db";
import { addStore } from "@/lib/storeSync";
import { storeConnectors } from "@/lib/stores";

export const maxDuration = 300;

export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const session = await getSession();
  if (!session || session.role === "client") return NextResponse.redirect(new URL("/login", req.url));
  const { kind } = await params;
  if (!(STORE_KINDS as readonly string[]).includes(kind)) return new NextResponse("Unknown store", { status: 404 });
  const c = storeConnectors[kind as StoreKind];
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/app/stores?${q}`, req.url));
    res.cookies.delete(`store_${kind}`);
    return res;
  };
  const sp = req.nextUrl.searchParams;
  const [state, orgId, clientId] = (req.cookies.get(`store_${kind}`)?.value ?? "").split(".");
  if (!state || sp.get("state") !== state || Number(orgId) !== session.orgId || !c.oauth) return back(`err=${kind}`);
  try {
    const code = sp.get("code");
    if (!code) throw new Error(sp.get("error_description") ?? sp.get("error") ?? "Access was not granted");
    const secrets = await c.oauth.exchange(code, `${req.nextUrl.origin}/api/store/${kind}/callback`);
    const r = await addStore(session.orgId, Number(clientId), kind as StoreKind, secrets);
    return back(`connected=${encodeURIComponent(r.store.name)}&n=${r.orders}`);
  } catch {
    return back(`err=${kind}`);
  }
}
