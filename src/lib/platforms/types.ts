import type { AdFormat, Platform } from "../db/schema";

export type DiscoveredAccount = {
  externalId: string;
  name: string;
  currency: string;
  timezone: string | null;
  extra?: Record<string, string>;
};

export type DailyRow = {
  campaignId: string;
  campaignName: string;
  date: string; // YYYY-MM-DD in the account's timezone
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  leads: number;
  purchases: number;
  messages: number;
  revenue: number;
};

// Same measures as DailyRow, one ad per row.
export type AdRow = Omit<DailyRow, "campaignId" | "campaignName"> & {
  adId: string;
  adName: string;
  campaignId: string | null;
  campaignName: string | null;
};

export type AdMeta = {
  adId: string;
  name: string;
  format: AdFormat;
  thumbnailUrl: string | null;
  status: string | null;
};

export type AccountRef = {
  externalId: string;
  timezone: string | null;
  extra: Record<string, string>;
};

// An org's tokens for one platform (access/refresh tokens, expiry).
export type Secrets = Record<string, string | number | undefined>;

// The platform apps (client IDs, secrets, developer token) are the product's
// own and live in env vars; each org only grants access through OAuth.
export type Connector = {
  platform: Platform;
  label: string;
  // Env vars this platform needs before agencies can connect it.
  requiredEnv: string[];
  // Platforms whose sign-in page depends on where the advertiser is (Amazon).
  regions?: { key: string; label: string }[];
  oauth: {
    authorizeUrl(redirectUri: string, state: string, opts?: { region?: string }): string;
    exchange(params: URLSearchParams, redirectUri: string): Promise<Secrets>;
  };
  isReady(secrets: Secrets): boolean;
  // May return updated secrets (refreshed tokens) to persist.
  prepare?(secrets: Secrets): Promise<Secrets>;
  listAccounts(secrets: Secrets): Promise<DiscoveredAccount[]>;
  fetchDaily(secrets: Secrets, account: AccountRef, since: string, until: string): Promise<DailyRow[]>;
  // Ad-level numbers and creatives, for platforms that offer them. `known` are
  // the ad ids already stored, so their thumbnails are only re-read when the ad
  // is still delivering (Meta's signed image links expire).
  fetchAds?(secrets: Secrets, account: AccountRef, since: string, until: string, known: Set<string>): Promise<{ rows: AdRow[]; ads: AdMeta[] }>;
};

export class AuthError extends Error {}

export function env(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not configured`);
  return v;
}

export function appConfigured(c: Connector) {
  return c.requiredEnv.every((k) => Boolean(process.env[k]));
}

export function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "0"));
  return Number.isFinite(n) ? n : 0;
}

export async function fetchJson<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store" });
  const text = await res.text();
  let body: any;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text.slice(0, 300) };
  }
  if (!res.ok) {
    const msg =
      body?.error?.message ?? body?.error_description ?? body?.message ?? body?.raw ?? res.statusText;
    const err = res.status === 401 || res.status === 403 ? new AuthError(msg) : new Error(msg);
    (err as any).status = res.status;
    (err as any).body = body;
    throw err;
  }
  return body as T;
}

// Split [since, until] into windows of at most `days` days (platform limits).
export function dateWindows(since: string, until: string, days: number): [string, string][] {
  const out: [string, string][] = [];
  let start = new Date(`${since}T00:00:00Z`);
  const end = new Date(`${until}T00:00:00Z`);
  while (start <= end) {
    const stop = new Date(start);
    stop.setUTCDate(stop.getUTCDate() + days - 1);
    const s = stop < end ? stop : end;
    out.push([start.toISOString().slice(0, 10), s.toISOString().slice(0, 10)]);
    start = new Date(s);
    start.setUTCDate(start.getUTCDate() + 1);
  }
  return out;
}
