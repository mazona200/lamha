import { addDays } from "../config";
import { AuthError, env, fetchJson } from "../platforms/types";
import { money, sleep, type OrderLite, type StoreConnector, type StoreSecrets } from "./types";

// Zid Merchant API through our Zid Partners app (ZID_CLIENT_ID/SECRET). Calls
// need two tokens: "Authorization" (Bearer) and the manager token, plus the
// store id. BETA: Zid's public docs don't show the full order-list schema, so
// totals and statuses are read defensively; check numbers against a real store.
const AUTH = "https://oauth.zid.sa/oauth";
const API = "https://api.zid.sa/v1";
const PER_PAGE = 100;
const MAX_PAGES = 200;

async function token(body: Record<string, string>): Promise<StoreSecrets> {
  const res = await fetch(`${AUTH}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ client_id: env("ZID_CLIENT_ID"), client_secret: env("ZID_CLIENT_SECRET"), ...body }),
    cache: "no-store",
  });
  const t = await res.json().catch(() => ({}));
  if (!res.ok || !t.access_token) throw new AuthError(`Zid sign-in failed: ${t.message ?? t.error ?? res.status}`);
  return { managerToken: t.access_token, authorization: t.Authorization ?? t.authorization, refreshToken: t.refresh_token, expiresAt: Date.now() + (Number(t.expires_in) || 31_536_000) * 1000 };
}

async function get(s: StoreSecrets, path: string, params: Record<string, string> = {}) {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers: Record<string, string> = { authorization: `Bearer ${s.authorization}`, "x-manager-token": String(s.managerToken), accept: "application/json", "accept-language": "en" };
  if (s.storeId) headers["store-id"] = String(s.storeId);
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchJson(url.toString(), { headers });
    } catch (e: any) {
      if (e.status === 429 && attempt < 4) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      throw e;
    }
  }
}

const statusOf = (o: any) => String(o.order_status?.code ?? o.order_status ?? o.status ?? "").toLowerCase();
const paymentOf = (o: any) => String(o.payment_status ?? o.payment?.status ?? "").toLowerCase();

export const zid: StoreConnector = {
  kind: "zid",
  label: "Zid",
  requiredEnv: ["ZID_CLIENT_ID", "ZID_CLIENT_SECRET"],
  oauth: {
    authorizeUrl(redirectUri, state) {
      const q = new URLSearchParams({ client_id: env("ZID_CLIENT_ID"), redirect_uri: redirectUri, response_type: "code", state });
      return `${AUTH}/authorize?${q}`;
    },
    exchange: (code, redirectUri) => token({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  },
  async prepare(s) {
    let next = s;
    if (Number(s.expiresAt ?? 0) < Date.now() + 7 * 86_400_000 && s.refreshToken) next = { ...s, ...(await token({ grant_type: "refresh_token", refresh_token: String(s.refreshToken) })) };
    if (!next.storeId) {
      const profile = await get(next, "managers/account/profile");
      const id = profile?.user?.store?.id ?? profile?.store?.id;
      if (id) next = { ...next, storeId: String(id), storeName: profile?.user?.store?.title ?? profile?.store?.title ?? "", storeCurrency: profile?.user?.store?.currency?.code ?? "" };
    }
    return next;
  },
  async verify(s) {
    if (!s.storeId) throw new AuthError("Zid didn't say which store this login belongs to.");
    return { name: String(s.storeName || "Zid store"), currency: String(s.storeCurrency || "SAR"), timezone: null, domain: String(s.storeId) };
  },
  async fetchOrders(s, _store, since, until) {
    const out: OrderLite[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const body = await get(s, "managers/store/orders", { page: String(page), per_page: String(PER_PAGE), date_from: addDays(since, -1), date_to: addDays(until, 1) });
      const rows: any[] = body.orders ?? body.data ?? [];
      for (const o of rows) {
        const total = money(o.order_total ?? o.total ?? o.transaction_amount);
        const status = statusOf(o);
        const pay = paymentOf(o);
        out.push({
          date: String(o.created_at ?? o.date ?? "").slice(0, 10),
          total,
          cancelled: status === "cancelled" || status === "canceled" || pay === "voided",
          refunded: pay === "refunded" || status === "returned" || status === "reversed" ? total : 0,
        });
      }
      if (rows.length < PER_PAGE) break;
    }
    return out;
  },
};
