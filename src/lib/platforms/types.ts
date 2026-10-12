import type { Platform } from "../db/schema";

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

export type AccountRef = {
  externalId: string;
  timezone: string | null;
  extra: Record<string, string>;
};

// Every field is optional on the stored secrets; each connector says which it needs.
export type Secrets = Record<string, string | number | undefined>;

export type Connector = {
  platform: Platform;
  label: string;
  // Fields the admin fills in on the Connections page (app credentials).
  setupFields: { key: string; label: string; secret?: boolean; help?: string }[];
  // OAuth platforms send the admin to the platform to approve access.
  oauth?: {
    authorizeUrl(secrets: Secrets, redirectUri: string, state: string): string;
    exchange(secrets: Secrets, params: URLSearchParams, redirectUri: string): Promise<Secrets>;
  };
  isReady(secrets: Secrets): boolean;
  // May return updated secrets (refreshed tokens) to persist.
  prepare?(secrets: Secrets): Promise<Secrets>;
  listAccounts(secrets: Secrets): Promise<DiscoveredAccount[]>;
  fetchDaily(secrets: Secrets, account: AccountRef, since: string, until: string): Promise<DailyRow[]>;
};

export class AuthError extends Error {}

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
