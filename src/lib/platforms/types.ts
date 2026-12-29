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

// What a platform lets Pace change. Only ever a pause or a resume.
export type Manage = {
  // The login was granted permission to change campaigns (not just read them).
  allowed(secrets: Secrets): boolean;
  setStatus(secrets: Secrets, target: { kind: "campaign" | "ad"; id: string }, to: "paused" | "active"): Promise<void>;
  // Live delivery status ("ACTIVE", "PAUSED", ...) for campaigns or ads, by id.
  statuses(secrets: Secrets, kind: "campaign" | "ad", ids: string[]): Promise<Map<string, string>>;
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
  // Campaigns with no tracked result in their whole history count clicks (lib/sync.ts settleResults).
  clicksWhenUntracked?: boolean;
  isReady(secrets: Secrets): boolean;
  // May return updated secrets (refreshed tokens) to persist.
  prepare?(secrets: Secrets): Promise<Secrets>;
  listAccounts(secrets: Secrets): Promise<DiscoveredAccount[]>;
  fetchDaily(secrets: Secrets, account: AccountRef, since: string, until: string): Promise<DailyRow[]>;
  // Ad-level numbers and creatives, for platforms that offer them. `known` are
  // the ad ids already stored, so their thumbnails are only re-read when the ad
  // is still delivering (Meta's signed image links expire).
  // Pause / resume from Pace, for platforms where that is built (Meta so far).
  manage?: Manage;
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

// Ad platforms throttle and hiccup. A throttled request (429) was never
// processed, so it is always safe to repeat; a server error (5xx) or a network
// drop is repeated only for reads (GET, or a POST marked `retry: true` that
// only queries). Waits are short (1s, 3s, 8s, or the server's Retry-After up
// to 20s) so a stuck platform fails the account in seconds, not by eating the
// whole sync's time budget.
const RETRY_WAITS_MS = [1000, 3000, 8000];
const MAX_RETRY_AFTER_MS = 20_000;
// Meta reports throttling and temporary faults as HTTP 400 with these error codes.
const META_TRANSIENT = new Set([1, 2, 4, 17, 32, 341, 613]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (ms: number) => Math.round(ms * (1 + Math.random() * 0.3));

export type FetchOptions = RequestInit & { retry?: boolean };

export async function fetchJson<T = any>(url: string, init: FetchOptions = {}): Promise<T> {
  const { retry, ...req } = init;
  const method = (req.method ?? "GET").toUpperCase();
  const readOnly = retry ?? (method === "GET" || method === "HEAD");
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { ...req, cache: "no-store" });
    } catch (e) {
      // Connection reset, DNS, timeout.
      if (readOnly && attempt < RETRY_WAITS_MS.length) {
        await sleep(jitter(RETRY_WAITS_MS[attempt]));
        continue;
      }
      throw e;
    }
    const text = await res.text();
    let body: any;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { raw: text.slice(0, 300) };
    }
    if (res.ok) return body as T;

    const throttled = res.status === 429 || META_TRANSIENT.has(body?.error?.code);
    const transient = throttled || (readOnly && res.status >= 500 && res.status <= 504);
    if (transient && (readOnly || res.status === 429) && attempt < RETRY_WAITS_MS.length) {
      const asked = Number(res.headers.get("retry-after")) * 1000;
      if (!(asked > MAX_RETRY_AFTER_MS)) {
        await sleep(Number.isFinite(asked) && asked > 0 ? asked : jitter(RETRY_WAITS_MS[attempt]));
        continue;
      }
    }

    const msg = body?.error?.message ?? body?.error_description ?? body?.message ?? body?.raw ?? res.statusText;
    const err = res.status === 401 || res.status === 403 ? new AuthError(msg) : new Error(throttled ? `${msg} (rate limited, still failing after ${attempt} ${attempt === 1 ? "retry" : "retries"})` : msg);
    (err as any).status = res.status;
    (err as any).body = body;
    throw err;
  }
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
