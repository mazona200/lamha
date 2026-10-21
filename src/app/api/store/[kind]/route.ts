import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { clients, getDb, STORE_KINDS, type StoreKind } from "@/lib/db";
import { storeConnectors } from "@/lib/stores";
import { storeAppConfigured } from "@/lib/stores/types";

// Starts Salla/Zid sign-in for one client's store.
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const session = await getSession();
  if (!session || session.role === "client") return NextResponse.redirect(new URL("/login", req.url));
  const { kind } = await params;
  if (!(STORE_KINDS as readonly string[]).includes(kind)) return new NextResponse("Unknown store", { status: 404 });
  const c = storeConnectors[kind as StoreKind];
  const clientId = Number(req.nextUrl.searchParams.get("clientId"));
  const [client] = Number.isInteger(clientId) ? await getDb().select().from(clients).where(and(eq(clients.id, clientId), eq(clients.orgId, session.orgId))) : [];
  if (!c.oauth || !storeAppConfigured(c) || !client) return NextResponse.redirect(new URL(`/app/stores?err=${kind}`, req.url));

  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(c.oauth.authorizeUrl(`${req.nextUrl.origin}/api/store/${kind}/callback`, state));
  // Bind the state to this workspace and client so a callback can't land elsewhere.
  res.cookies.set(`store_${kind}`, `${state}.${session.orgId}.${client.id}`, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
