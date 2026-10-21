import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getOrg, getSession } from "@/lib/auth";
import { CURRENCIES } from "@/lib/config";
import { MARKETPLACES, type Marketplace } from "@/lib/db";
import { FIELDS, importMarketplaceFile, MAX_FILE_BYTES, previewFile, type Mapping } from "@/lib/marketplace";

export const maxDuration = 60;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Delivery-app report import (see lib/marketplace.ts). Two calls with the same
// file: mode=preview returns the detected columns, mode=import saves the rows.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role === "client") return NextResponse.json({ error: "Sign in as an admin first." }, { status: 401 });

  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Choose a CSV or Excel file first." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "That file is over 4 MB. Split it into smaller files." }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());

  try {
    if (fd.get("mode") === "preview") {
      return NextResponse.json(await previewFile(buf, file.name));
    }

    const marketplace = String(fd.get("marketplace") ?? "");
    if (!(MARKETPLACES as readonly string[]).includes(marketplace)) return NextResponse.json({ error: "Choose which platform this report is from." }, { status: 400 });

    let mapping: Mapping = {};
    try {
      const raw = JSON.parse(String(fd.get("mapping") ?? "{}"));
      for (const f of FIELDS) if (Number.isInteger(raw[f]) && raw[f] >= 0 && raw[f] < 500) mapping[f] = raw[f];
    } catch {
      return NextResponse.json({ error: "The column choices couldn't be read." }, { status: 400 });
    }
    if (mapping.spend === undefined && mapping.orders === undefined && mapping.revenue === undefined) {
      return NextResponse.json({ error: "Pick at least one number column: ad spend, orders or sales." }, { status: 400 });
    }

    const org = await getOrg(session.orgId);
    const currency = String(fd.get("currency") ?? org.currency).toUpperCase();
    if (!(CURRENCIES as readonly string[]).includes(currency)) return NextResponse.json({ error: "Unknown currency." }, { status: 400 });
    const from = String(fd.get("from") ?? "");
    const to = String(fd.get("to") ?? "") || from;
    if (mapping.date === undefined && !(ISO.test(from) && ISO.test(to))) {
      return NextResponse.json({ error: "This file has no date column. Choose the period it covers." }, { status: 400 });
    }
    const clientId = Number(fd.get("clientId")) || undefined;

    const result = await importMarketplaceFile({
      orgId: session.orgId,
      marketplace: marketplace as Marketplace,
      buf,
      fileName: file.name,
      mapping,
      clientId,
      currency,
      period: ISO.test(from) ? { from, to } : undefined,
    });
    for (const path of ["/app", "/app/details", "/app/clients", "/app/import", "/app/connections"]) revalidatePath(path);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "That file couldn't be read." }, { status: 400 });
  }
}
