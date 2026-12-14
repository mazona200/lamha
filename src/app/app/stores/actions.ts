"use server";

// Every action re-reads the session and scopes writes to session.orgId.
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Result } from "../actions";
import { getOrg, requireAdmin } from "@/lib/auth";
import { todayISO } from "@/lib/config";
import { clients, getDb, stores } from "@/lib/db";
import { loadConverter } from "@/lib/fx";
import { getT } from "@/lib/i18n/server";
import { addStore, removeStore, syncStore } from "@/lib/storeSync";
import { shopDomain } from "@/lib/stores/shopify";
import { vendorList, type Market } from "@/lib/stores/deliveryHero";
import { HUNGERSTATION_MARKETS } from "@/lib/stores/hungerstation";
import { TALABAT_MARKETS } from "@/lib/stores/talabat";
import { publicHttpsUrl, type StoreSecrets } from "@/lib/stores/types";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function ownClient(orgId: number, fd: FormData) {
  const id = Number(fd.get("clientId"));
  const [c] = Number.isInteger(id) ? await getDb().select().from(clients).where(and(eq(clients.id, id), eq(clients.orgId, orgId))) : [];
  return c ?? null;
}

async function connect(fd: FormData, kind: "shopify" | "woocommerce" | "talabat" | "hungerstation", build: () => Promise<StoreSecrets>): Promise<Result> {
  const s = await requireAdmin();
  const t = await getT();
  const client = await ownClient(s.orgId, fd);
  if (!client) return { ok: false, message: t("Choose a client.") };
  let secrets: StoreSecrets;
  try {
    secrets = await build();
  } catch (e: any) {
    return { ok: false, message: t(e.message) };
  }
  try {
    const r = await addStore(s.orgId, client.id, kind, secrets);
    revalidatePath("/app/stores");
    if (r.error) return { ok: false, message: t("Connected {store}, but the first sync failed: {error}", { store: r.store.name, error: r.error }) };
    const n = r.orders.toLocaleString("en-US");
    if (kind === "talabat" || kind === "hungerstation") return { ok: true, message: t("Connected {store}: {n} orders from the last 60 days.", { store: r.store.name, n }) };
    return { ok: true, message: t("Connected {store}: {n} orders from the last 90 days.", { store: r.store.name, n }) };
  } catch (e: any) {
    return { ok: false, message: t("Couldn't connect: {error}", { error: String(e.message ?? e) }) };
  }
}

export async function connectShopify(_: Result | null, fd: FormData): Promise<Result> {
  return connect(fd, "shopify", async () => {
    const shop = shopDomain(str(fd, "shop"));
    const token = str(fd, "token");
    const clientId = str(fd, "appClientId");
    const clientSecret = str(fd, "appClientSecret");
    if (token) return { shop, token };
    if (clientId && clientSecret) return { shop, clientId, clientSecret };
    throw new Error("Paste an Admin API access token, or the app's Client ID and secret.");
  });
}

export async function connectWoo(_: Result | null, fd: FormData): Promise<Result> {
  return connect(fd, "woocommerce", async () => {
    const url = await publicHttpsUrl(str(fd, "url"));
    const key = str(fd, "key");
    const secret = str(fd, "secret");
    if (!/^ck_\w+$/.test(key) || !/^cs_\w+$/.test(secret)) throw new Error("WooCommerce keys start with ck_ and cs_.");
    return { url: `${url.origin}${url.pathname.replace(/\/$/, "")}`, key, secret };
  });
}

// Talabat and HungerStation share Delivery Hero's Partner API.
function connectDeliveryHero(fd: FormData, kind: "talabat" | "hungerstation", label: string, markets: Record<string, Market>) {
  return connect(fd, kind, async () => {
    const clientId = str(fd, "dhClientId");
    const clientSecret = str(fd, "dhClientSecret");
    const chainId = str(fd, "chainId");
    const vendors = vendorList(str(fd, "vendors"));
    const keys = Object.keys(markets);
    const country = keys.length === 1 ? keys[0] : str(fd, "country");
    if (!clientId || !clientSecret) throw new Error(`Paste the Client ID and secret from the ${label} Partner Portal.`);
    if (!/^[\w-]{3,64}$/.test(chainId)) throw new Error(`Paste the Chain ID from the ${label} Partner Portal.`);
    if (!vendors.length || vendors.some((v) => !/^[\w-]{2,40}$/.test(v))) throw new Error("Add the branch codes, separated by commas.");
    if (!markets[country]) throw new Error("Choose the country.");
    return { clientId, clientSecret, chainId, vendors: vendors.join(","), country };
  });
}

export async function connectTalabat(_: Result | null, fd: FormData): Promise<Result> {
  return connectDeliveryHero(fd, "talabat", "Talabat", TALABAT_MARKETS);
}

export async function connectHungerStation(_: Result | null, fd: FormData): Promise<Result> {
  return connectDeliveryHero(fd, "hungerstation", "HungerStation", HUNGERSTATION_MARKETS);
}

export async function deleteStore(fd: FormData) {
  const s = await requireAdmin();
  await removeStore(s.orgId, Number(fd.get("id")));
  revalidatePath("/app/stores");
}

export async function syncOneStore(fd: FormData) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [store] = await getDb().select().from(stores).where(and(eq(stores.id, Number(fd.get("id"))), eq(stores.orgId, s.orgId)));
  if (!store) return;
  await syncStore(store, await loadConverter(org.currency), todayISO(org.timezone));
  revalidatePath("/app/stores");
}
