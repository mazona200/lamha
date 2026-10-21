import { addDays } from "../config";
import { AuthError } from "../platforms/types";
import { money, publicHttpsUrl, type OrderLite, type StoreConnector, type StoreSecrets } from "./types";

// WooCommerce REST API v3 with a read-only consumer key/secret (WooCommerce →
// Settings → Advanced → REST API). Some hosts strip the Authorization header,
// so a 401 is retried with the keys as query parameters (over HTTPS only).
const PER_PAGE = 100;
const MAX_PAGES = 200;
const LOST = new Set(["cancelled", "failed"]);
const SKIP = new Set(["trash", "auto-draft", "checkout-draft"]);

async function get(s: StoreSecrets, path: string, params: Record<string, string> = {}): Promise<any> {
  const base = await publicHttpsUrl(String(s.url));
  const url = new URL(`${base.origin}${base.pathname.replace(/\/$/, "")}/wp-json/wc/v3/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const basic = Buffer.from(`${s.key}:${s.secret}`).toString("base64");
  let res = await fetch(url, { headers: { authorization: `Basic ${basic}`, accept: "application/json" }, cache: "no-store", redirect: "error" });
  if (res.status === 401) {
    url.searchParams.set("consumer_key", String(s.key));
    url.searchParams.set("consumer_secret", String(s.secret));
    res = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store", redirect: "error" });
  }
  const body = await res.json().catch(() => null);
  if (res.status === 401 || res.status === 403) throw new AuthError(`WooCommerce didn't accept the keys${body?.message ? `: ${body.message}` : ""}.`);
  if (res.status === 404) throw new Error("No WooCommerce API at that address. Check the site URL and that permalinks aren't set to “Plain”.");
  if (!res.ok || body == null) throw new Error(body?.message ?? `The store said ${res.status}`);
  return body;
}

export const woocommerce: StoreConnector = {
  kind: "woocommerce",
  label: "WooCommerce",
  requiredEnv: [],
  async verify(s) {
    const base = await publicHttpsUrl(String(s.url));
    const [latest, site]: [any, any] = await Promise.all([
      get(s, "orders", { per_page: "1" }),
      fetch(`${base.origin}/wp-json`, { cache: "no-store", redirect: "error" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ]);
    const currency = Array.isArray(latest) && latest[0]?.currency ? String(latest[0].currency) : await get(s, "settings/general/woocommerce_currency").then((r) => String(r.value)).catch(() => "");
    return { name: site?.name || base.hostname, currency, timezone: site?.timezone_string || null, domain: `${base.origin}${base.pathname.replace(/\/$/, "")}` };
  },
  async fetchOrders(s, _store, since, until) {
    // date_created is already in the site's own timezone.
    const out: OrderLite[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const rows: any[] = await get(s, "orders", {
        after: `${addDays(since, -1)}T00:00:00`,
        before: `${addDays(until, 1)}T23:59:59`,
        per_page: String(PER_PAGE),
        page: String(page),
        status: "any",
        orderby: "date",
        order: "asc",
      });
      for (const o of rows) {
        if (SKIP.has(o.status)) continue;
        const total = money(o.total);
        const refunds = Array.isArray(o.refunds) ? o.refunds.reduce((a: number, r: any) => a + Math.abs(money(r.total)), 0) : 0;
        out.push({
          date: String(o.date_created ?? "").slice(0, 10),
          total,
          cancelled: LOST.has(o.status),
          // A fully refunded order may list no refund lines in the list response.
          refunded: o.status === "refunded" ? Math.max(refunds, total) : refunds,
        });
      }
      if (rows.length < PER_PAGE) break;
    }
    return out;
  },
};
