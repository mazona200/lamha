import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { StoreKind } from "../db";

// One local day of a store's orders, in the store's currency.
export type StoreDay = { date: string; orders: number; cancelled: number; revenue: number; lost: number };

// An order reduced to what true ROAS needs.
export type OrderLite = {
  date: string; // YYYY-MM-DD in the store's timezone
  total: number;
  cancelled: boolean;
  refunded: number; // refunds/returns on an order that wasn't cancelled
};

export type StoreSecrets = Record<string, string | number | undefined>;
export type StoreInfo = { name: string; currency: string; timezone: string | null; domain: string };

export type StoreConnector = {
  kind: StoreKind;
  label: string;
  // Salla and Zid sign in through the product's own partner app (env vars);
  // Shopify and WooCommerce use credentials the agency pastes in.
  requiredEnv: string[];
  oauth?: {
    authorizeUrl(redirectUri: string, state: string): string;
    exchange(code: string, redirectUri: string): Promise<StoreSecrets>;
  };
  // May return refreshed tokens to persist (Salla rotates its refresh token on every use).
  prepare?(secrets: StoreSecrets): Promise<StoreSecrets>;
  verify(secrets: StoreSecrets): Promise<StoreInfo>;
  fetchOrders(secrets: StoreSecrets, store: { timezone: string | null }, since: string, until: string): Promise<OrderLite[]>;
};

export function storeAppConfigured(c: StoreConnector) {
  return c.requiredEnv.every((k) => Boolean(process.env[k]));
}

// Orders → one row per day. A cancelled order counts in full as lost; on the
// rest, refunds count up to the order's value.
export function toDays(orders: OrderLite[], since: string, until: string): StoreDay[] {
  const by = new Map<string, StoreDay>();
  for (const o of orders) {
    if (o.date < since || o.date > until || !(o.total >= 0)) continue;
    const d = by.get(o.date) ?? { date: o.date, orders: 0, cancelled: 0, revenue: 0, lost: 0 };
    d.orders++;
    d.revenue += o.total;
    if (o.cancelled) {
      d.cancelled++;
      d.lost += o.total;
    } else {
      d.lost += Math.min(Math.max(o.refunded, 0), o.total);
    }
    by.set(o.date, d);
  }
  return [...by.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// UTC instant → local calendar date in `timeZone` (falls back to UTC).
export function localDate(iso: string, timeZone: string | null) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone ?? "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const money = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "0").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^22[4-9]\./, /^2[3-5]\d\./];
const isPrivate = (ip: string) =>
  isIP(ip) === 4 ? PRIVATE_V4.some((r) => r.test(ip)) : /^(::1?$|f[cd]|fe[89ab]|::ffff:(10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\.)/i.test(ip);

// A store URL typed in by a user is fetched from our servers, so it must be a
// public HTTPS site — never localhost, a private network or a cloud metadata address.
export async function publicHttpsUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    throw new Error("That doesn't look like a web address.");
  }
  if (url.protocol !== "https:") throw new Error("The store must use https://.");
  if (url.username || url.password || (url.port && url.port !== "443")) throw new Error("Use the store's plain https:// address.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local") || !host.includes(".")) {
    throw new Error("That address isn't a public website.");
  }
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error("That website couldn't be found.");
  if (addrs.some((a) => isPrivate(a.address))) throw new Error("That address isn't a public website.");
  return url;
}
