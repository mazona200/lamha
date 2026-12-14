import { AuthError } from "../platforms/types";
import { localDate, money, sleep, type OrderLite, type StoreConnector, type StoreSecrets } from "./types";

// Talabat Partner API v2 (developer.talabat.com/api-specifications).
// OAuth 2.0 client credentials, made in the Talabat Partner Portal under
// All Settings → Shop Integrations Plugin. One key covers every branch of a
// chain; each branch is a "vendor" with a short code (e.g. "naez").
// Order history reaches back 60 days at most.
const HOST = "https://talabat.partner.deliveryhero.io";
const PAGE_SIZE = 500;
const MAX_PAGES = 100;
const HISTORY_DAYS = 59;

// talabat markets → currency and timezone. Orders carry the country too, but a
// branch with no orders yet doesn't, so the agency picks it when connecting.
export const TALABAT_MARKETS: Record<string, { name: string; currency: string; timezone: string }> = {
  ae: { name: "UAE", currency: "AED", timezone: "Asia/Dubai" },
  kw: { name: "Kuwait", currency: "KWD", timezone: "Asia/Kuwait" },
  qa: { name: "Qatar", currency: "QAR", timezone: "Asia/Qatar" },
  bh: { name: "Bahrain", currency: "BHD", timezone: "Asia/Bahrain" },
  om: { name: "Oman", currency: "OMR", timezone: "Asia/Muscat" },
  jo: { name: "Jordan", currency: "JOD", timezone: "Asia/Amman" },
  iq: { name: "Iraq", currency: "IQD", timezone: "Asia/Baghdad" },
  eg: { name: "Egypt", currency: "EGP", timezone: "Africa/Cairo" },
};

export function vendorList(raw: unknown) {
  return [...new Set(String(raw ?? "").split(/[\s,]+/).map((v) => v.trim()).filter(Boolean))];
}

// Tokens live ~2 hours; keep one per client ID for the life of the function.
const tokens = new Map<string, { token: string; until: number }>();

async function token(s: StoreSecrets): Promise<string> {
  const id = String(s.clientId ?? "");
  const hit = tokens.get(id);
  if (hit && hit.until > Date.now()) return hit.token;
  const res = await fetch(`${HOST}/v2/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: String(s.clientSecret ?? "") }),
    cache: "no-store",
  });
  const body: any = await res.json().catch(() => null);
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new AuthError("Talabat didn't accept the Client ID and secret.");
  if (!res.ok || !body?.access_token) throw new Error(`Talabat sign-in failed (${res.status}).`);
  tokens.set(id, { token: body.access_token, until: Date.now() + Math.max(60, Number(body.expires_in) || 3600) * 1000 - 60_000 });
  return body.access_token;
}

async function get(s: StoreSecrets, path: string, params: Record<string, string>): Promise<any> {
  const url = new URL(`${HOST}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${await token(s)}`, accept: "application/json" }, cache: "no-store" });
    if (res.status === 429 && attempt < 3) {
      await sleep(2000 * (attempt + 1));
      continue;
    }
    const body: any = await res.json().catch(() => null);
    if (res.status === 401) {
      tokens.delete(String(s.clientId ?? ""));
      throw new AuthError("Talabat rejected the access key. Make a new Client ID and secret in the Partner Portal.");
    }
    if (res.status === 403) throw new AuthError("This key can't read that chain or branch. Check the Chain ID and branch codes.");
    if (res.status === 404) throw new Error("Talabat couldn't find that chain or branch. Check the Chain ID and branch codes.");
    if (!res.ok || body == null) throw new Error(body?.message ?? `Talabat said ${res.status}`);
    return body;
  }
}

const ordersPath = (s: StoreSecrets, vendor: string) =>
  `/v2/chains/${encodeURIComponent(String(s.chainId))}/vendors/${encodeURIComponent(vendor)}/orders`;

const iso = (d: Date) => d.toISOString().slice(0, 19) + "Z";

// One order → what true ROAS needs. sub_total is the basket after discounts,
// before delivery and service fees (which aren't the brand's sales).
export function talabatOrder(o: any, timeZone: string | null): OrderLite | null {
  const created = o?.sys?.created_at ?? o?.created_at;
  const date = created ? localDate(String(created), timeZone) : "";
  if (!date) return null;
  const p = o?.payment ?? {};
  const total = money(p.sub_total ?? p.order_total);
  const status = String(o?.status ?? "").toUpperCase();
  return { date, total, cancelled: status === "CANCELLED" || status === "CANCELED", refunded: 0 };
}

export const talabat: StoreConnector = {
  kind: "talabat",
  label: "Talabat",
  requiredEnv: [],
  async verify(s) {
    const market = TALABAT_MARKETS[String(s.country)];
    if (!market) throw new Error("Choose the country.");
    const vendors = vendorList(s.vendors);
    if (!vendors.length) throw new Error("Add at least one branch code.");
    const since = iso(new Date(Date.now() - 7 * 86_400_000));
    let name = "";
    for (const v of vendors) {
      const body = await get(s, ordersPath(s, v), { start_time: since, end_time: iso(new Date()), page_size: "1", page: "1" });
      name ||= String(body?.orders?.[0]?.client?.name ?? "");
    }
    return {
      name: name || `Talabat ${vendors.join(", ")}`,
      currency: market.currency,
      timezone: market.timezone,
      domain: `${s.chainId}:${vendors.slice().sort().join(",")}`,
    };
  },
  async fetchOrders(s, store, since, until) {
    const earliest = Date.now() - HISTORY_DAYS * 86_400_000;
    // A day early so local midnight in any market is covered; toDays trims the edges.
    const start = new Date(Math.max(Date.parse(`${since}T00:00:00Z`) - 86_400_000, earliest));
    const end = new Date(Math.min(Date.parse(`${until}T23:59:59Z`) + 86_400_000, Date.now()));
    const out: OrderLite[] = [];
    for (const v of vendorList(s.vendors)) {
      for (let page = 1; page <= MAX_PAGES; page++) {
        const body = await get(s, ordersPath(s, v), { start_time: iso(start), end_time: iso(end), page_size: String(PAGE_SIZE), page: String(page) });
        const rows: any[] = Array.isArray(body?.orders) ? body.orders : [];
        for (const o of rows) {
          const lite = talabatOrder(o, store.timezone);
          if (lite) out.push(lite);
        }
        if (!rows.length || page >= Number(body?.total_pages ?? page)) break;
      }
    }
    return out;
  },
};
