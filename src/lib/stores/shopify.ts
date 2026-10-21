import { AuthError } from "../platforms/types";
import { localDate, money, sleep, type OrderLite, type StoreConnector, type StoreSecrets } from "./types";

// Shopify Admin GraphQL. Two ways in, both pasted by the agency:
//  - an Admin API access token (shpat_…) from an existing custom app, or
//  - a Dev Dashboard app's Client ID + secret, exchanged for a 24-hour token
//    (client-credentials grant; new "legacy custom apps" can't be made since 2026).
// Needs read_orders; without read_all_orders Shopify only returns the last 60 days.
const API = "2025-10";
const PAGE = 250;
const MAX_PAGES = 200;

export function shopDomain(raw: string) {
  const host = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const full = host.endsWith(".myshopify.com") ? host : `${host}.myshopify.com`;
  // Only Shopify's own hosts: this value decides where we send the token.
  if (!/^[a-z0-9][a-z0-9-]{0,60}\.myshopify\.com$/.test(full)) throw new Error("Use the store's myshopify.com address, e.g. my-store.myshopify.com.");
  return full;
}

async function clientCredentials(s: StoreSecrets): Promise<StoreSecrets> {
  const res = await fetch(`https://${s.shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: String(s.clientId), client_secret: String(s.clientSecret) }),
    cache: "no-store",
    redirect: "error",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const msg = body.error_description ?? body.error ?? `Shopify said ${res.status}`;
    throw res.status === 400 || res.status === 401 || res.status === 403 ? new AuthError(`Shopify didn't accept the Client ID and secret: ${msg}`) : new Error(msg);
  }
  return { ...s, token: body.access_token, expiresAt: Date.now() + (Number(body.expires_in) || 86_400) * 1000 };
}

async function gql<T = any>(s: StoreSecrets, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://${s.shop}/admin/api/${API}/graphql.json`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-shopify-access-token": String(s.token) },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      redirect: "error",
    });
    if (res.status === 401 || res.status === 403) throw new AuthError("Shopify rejected the access token. Check it, or that the app has read_orders.");
    if (res.status === 429 && attempt < 4) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Shopify said ${res.status}`);
    const errors: { message: string; extensions?: { code?: string } }[] = body.errors ?? [];
    if (errors.some((e) => e.extensions?.code === "THROTTLED") && attempt < 4) {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    if (errors.length) {
      const msg = errors[0].message;
      throw /access denied|scope/i.test(msg) ? new AuthError(`Shopify: ${msg}. The app needs the read_orders scope.`) : new Error(`Shopify: ${msg}`);
    }
    return body.data as T;
  }
}

const ORDERS = `query Orders($first: Int!, $after: String, $q: String!) {
  orders(first: $first, after: $after, query: $q, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes {
      createdAt
      cancelledAt
      test
      totalPriceSet { shopMoney { amount } }
      totalRefundedSet { shopMoney { amount } }
    }
  }
}`;

export const shopify: StoreConnector = {
  kind: "shopify",
  label: "Shopify",
  requiredEnv: [],
  async prepare(s) {
    if (!s.clientId || !s.clientSecret) return s;
    // Renew a client-credentials token a few minutes before it expires.
    if (s.token && Number(s.expiresAt ?? 0) > Date.now() + 5 * 60_000) return s;
    return clientCredentials(s);
  },
  async verify(s) {
    const data = await gql(s, `{ shop { name currencyCode ianaTimezone myshopifyDomain } }`);
    return { name: data.shop.name, currency: data.shop.currencyCode, timezone: data.shop.ianaTimezone ?? null, domain: data.shop.myshopifyDomain ?? String(s.shop) };
  },
  async fetchOrders(s, store, since, until) {
    // Search a day wider on each side (UTC vs the shop's timezone); toDays trims to the range.
    const from = new Date(Date.parse(`${since}T00:00:00Z`) - 86_400_000).toISOString();
    const to = new Date(Date.parse(`${until}T23:59:59Z`) + 86_400_000).toISOString();
    const q = `created_at:>='${from}' created_at:<='${to}'`;
    const out: OrderLite[] = [];
    let after: string | null = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const data: any = await gql(s, ORDERS, { first: PAGE, after, q });
      for (const o of data.orders.nodes) {
        if (o.test) continue;
        out.push({
          date: localDate(o.createdAt, store.timezone),
          total: money(o.totalPriceSet?.shopMoney?.amount),
          cancelled: Boolean(o.cancelledAt),
          refunded: money(o.totalRefundedSet?.shopMoney?.amount),
        });
      }
      if (!data.orders.pageInfo.hasNextPage) break;
      after = data.orders.pageInfo.endCursor;
    }
    return out;
  },
};
