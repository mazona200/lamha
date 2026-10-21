import { addDays } from "../config";
import { AuthError, env, fetchJson } from "../platforms/types";
import { money, sleep, type OrderLite, type StoreConnector, type StoreSecrets } from "./types";

// Salla Merchant API through our Salla Partners app (SALLA_CLIENT_ID/SECRET).
// Access tokens last 14 days; the refresh token is single-use, so every
// refresh's new pair must be saved (the sync does, via prepare()).
const AUTH = "https://accounts.salla.sa/oauth2";
const API = "https://api.salla.dev/admin/v2";
const MAX_PAGES = 400; // 30 per page
const LOST = new Set(["canceled", "cancelled"]);
const RETURNED = new Set(["restored", "restoring", "refunded"]);

async function token(body: Record<string, string>): Promise<StoreSecrets> {
  const res = await fetch(`${AUTH}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ client_id: env("SALLA_CLIENT_ID"), client_secret: env("SALLA_CLIENT_SECRET"), ...body }),
    cache: "no-store",
  });
  const t = await res.json().catch(() => ({}));
  if (!res.ok || !t.access_token) throw new AuthError(`Salla sign-in failed: ${t.error_description ?? t.error ?? res.status}`);
  return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: Date.now() + (Number(t.expires_in) || 1_209_600) * 1000 };
}

async function get(s: StoreSecrets, path: string, params: Record<string, string> = {}) {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchJson(url.toString(), { headers: { authorization: `Bearer ${s.accessToken}`, accept: "application/json" } });
    } catch (e: any) {
      if (e.status === 429 && attempt < 4) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      throw e;
    }
  }
}

export const salla: StoreConnector = {
  kind: "salla",
  label: "Salla",
  requiredEnv: ["SALLA_CLIENT_ID", "SALLA_CLIENT_SECRET"],
  oauth: {
    authorizeUrl(redirectUri, state) {
      const q = new URLSearchParams({ client_id: env("SALLA_CLIENT_ID"), response_type: "code", redirect_uri: redirectUri, scope: "offline_access", state });
      return `${AUTH}/auth?${q}`;
    },
    exchange: (code, redirectUri) => token({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  },
  async prepare(s) {
    if (Number(s.expiresAt ?? 0) > Date.now() + 24 * 3600_000) return s;
    return token({ grant_type: "refresh_token", refresh_token: String(s.refreshToken) });
  },
  async verify(s) {
    const info = await get(s, "store/info");
    const d = info.data ?? {};
    return { name: d.name ?? "Salla store", currency: d.currency ?? "SAR", timezone: null, domain: String(d.id ?? d.domain ?? "") };
  },
  async fetchOrders(s, _store, since, until) {
    const out: OrderLite[] = [];
    // Pages must be read in order and within 15 minutes (Salla caches the list).
    for (let page = 1; page <= MAX_PAGES; page++) {
      const body = await get(s, "orders", { from_date: addDays(since, -1), to_date: addDays(until, 1), page: String(page), per_page: "30", sort_by: "created_at-asc" });
      for (const o of body.data ?? []) {
        const slug = String(o.status?.slug ?? "").toLowerCase();
        const total = money(o.total?.amount ?? o.amounts?.total?.amount);
        out.push({
          // "2026-08-02 18:08:47.000000" in the store's own timezone.
          date: String(o.date?.date ?? "").slice(0, 10),
          total,
          cancelled: LOST.has(slug),
          refunded: RETURNED.has(slug) ? total : 0,
        });
      }
      const p = body.pagination ?? {};
      if (!p.totalPages || page >= p.totalPages) break;
    }
    return out;
  },
};
