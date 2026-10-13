import { gunzipSync } from "node:zlib";
import { addDays } from "../config";
import { AuthError, env, num, type Connector, type DailyRow, type Secrets } from "./types";

// Amazon Ads API (Sponsored Products, Sponsored Brands, Sponsored Display).
// Docs: advertising.amazon.com/API/docs/en-us/guides/get-started and
// …/guides/reporting/v3/report-types/campaign. Reporting v3 is supported
// until 30 June 2027; after that, move to the new Ads API reporting.
//
// Sign-in happens on the advertiser's regional Amazon site; the tokens then
// work in every region, so accounts are listed from all three hosts.
// Egypt, the UAE and Saudi Arabia are in the EU region.
const REGIONS = {
  eu: { label: "Europe & Middle East (Egypt, UAE, Saudi, UK…)", login: "https://eu.account.amazon.com/ap/oa", token: "https://api.amazon.co.uk/auth/o2/token", api: "https://advertising-api-eu.amazon.com" },
  na: { label: "North America (US, Canada, Mexico, Brazil)", login: "https://www.amazon.com/ap/oa", token: "https://api.amazon.com/auth/o2/token", api: "https://advertising-api.amazon.com" },
  fe: { label: "Far East (Japan, Australia, Singapore)", login: "https://apac.account.amazon.com/ap/oa", token: "https://api.amazon.co.jp/auth/o2/token", api: "https://advertising-api-fe.amazon.com" },
} as const;
type Region = keyof typeof REGIONS;
const regionOf = (v: unknown): Region => (typeof v === "string" && v in REGIONS ? (v as Region) : "eu");

// One report per ad product. Data older than `retention` days is gone.
const PRODUCTS = [
  { key: "sp", adProduct: "SPONSORED_PRODUCTS", reportTypeId: "spCampaigns", retention: 95, purchases: "purchases7d", sales: "sales7d" },
  { key: "sb", adProduct: "SPONSORED_BRANDS", reportTypeId: "sbCampaigns", retention: 60, purchases: "purchases", sales: "sales" },
  { key: "sd", adProduct: "SPONSORED_DISPLAY", reportTypeId: "sdCampaigns", retention: 65, purchases: "purchases", sales: "sales" },
] as const;
const MAX_RANGE_DAYS = 31;
// Amazon builds reports asynchronously; wait this long before leaving it for the next sync.
const POLL_MS = 150_000;

async function tokenRequest(region: Region, body: Record<string, string>) {
  const res = await fetch(REGIONS[region].token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("AMAZON_CLIENT_ID"), client_secret: env("AMAZON_CLIENT_SECRET"), ...body }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!res.ok || !json.access_token) {
    const msg = json.error_description ?? json.error ?? `Amazon sign-in failed (${res.status})`;
    if (json.error === "invalid_grant" || res.status === 400 || res.status === 401) throw new AuthError(`Amazon access expired. Reconnect Amazon. (${msg})`);
    throw new Error(msg);
  }
  return json;
}

async function api<T = any>(s: Secrets, region: Region, path: string, init: RequestInit & { profileId?: string } = {}): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = {
    authorization: `Bearer ${s.accessToken}`,
    "amazon-advertising-api-clientid": env("AMAZON_CLIENT_ID"),
    ...(init.profileId ? { "amazon-advertising-api-scope": init.profileId } : {}),
    ...((init.headers as Record<string, string>) ?? {}),
  };
  const res = await fetch(`${REGIONS[region].api}${path}`, { ...init, headers, cache: "no-store" });
  const text = await res.text();
  let body: any;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text.slice(0, 300) };
  }
  if (res.status === 401) throw new AuthError("Amazon access expired. Reconnect Amazon.");
  return { status: res.status, body };
}

// Split [since, until] into windows Amazon accepts (31 days max each).
function windows(since: string, until: string) {
  const out: [string, string][] = [];
  for (let start = since; start <= until; start = addDays(start, MAX_RANGE_DAYS)) {
    const end = addDays(start, MAX_RANGE_DAYS - 1);
    out.push([start, end < until ? end : until]);
  }
  return out;
}

async function createReport(s: Secrets, region: Region, profileId: string, p: (typeof PRODUCTS)[number], from: string, to: string) {
  const { status, body } = await api(s, region, "/reporting/reports", {
    method: "POST",
    profileId,
    headers: { "content-type": "application/vnd.createasyncreportrequest.v3+json" },
    body: JSON.stringify({
      name: `lamha ${p.key} ${from} ${to}`,
      startDate: from,
      endDate: to,
      configuration: {
        adProduct: p.adProduct,
        groupBy: ["campaign"],
        columns: ["date", "campaignId", "campaignName", "impressions", "clicks", "cost", p.purchases, p.sales],
        reportTypeId: p.reportTypeId,
        timeUnit: "DAILY",
        format: "GZIP_JSON",
      },
    }),
  });
  if (status === 200 || status === 202) return String(body.reportId);
  // The same request made earlier is still being built: reuse it.
  const dup = /duplicate of\s*:?\s*([\w-]+)/i.exec(String(body.detail ?? body.message ?? ""));
  if (status === 425 && dup) return dup[1];
  // The advertiser doesn't use this ad product (or isn't allowed it): nothing to report.
  if (status === 400 || status === 403 || status === 404) return null;
  throw new Error(`Amazon report request failed (${status}): ${String(body.detail ?? body.message ?? "").slice(0, 200)}`);
}

async function waitAndDownload(s: Secrets, region: Region, profileId: string, reportId: string, deadline: number): Promise<any[]> {
  for (let delay = 3000; ; delay = Math.min(delay * 1.5, 15000)) {
    const { status, body } = await api(s, region, `/reporting/reports/${reportId}`, { profileId });
    if (status !== 200) throw new Error(`Amazon report status failed (${status})`);
    if (body.status === "COMPLETED" && body.url) {
      const file = await fetch(body.url, { cache: "no-store" });
      if (!file.ok) throw new Error(`Amazon report download failed (${file.status})`);
      const rows = JSON.parse(gunzipSync(Buffer.from(await file.arrayBuffer())).toString("utf8"));
      return Array.isArray(rows) ? rows : [];
    }
    if (body.status === "FAILED") throw new Error(`Amazon couldn’t build the report: ${body.failureReason ?? "unknown reason"}`);
    if (Date.now() + delay > deadline) throw new Error("Amazon is still preparing the report; it will be picked up on the next sync.");
    await new Promise((r) => setTimeout(r, delay));
  }
}

export const amazon: Connector = {
  platform: "amazon",
  label: "Amazon Ads",
  requiredEnv: ["AMAZON_CLIENT_ID", "AMAZON_CLIENT_SECRET"],
  regions: (Object.keys(REGIONS) as Region[]).map((key) => ({ key, label: REGIONS[key].label })),
  isReady: (s) => Boolean(s.refreshToken),

  oauth: {
    authorizeUrl(redirectUri, state, opts) {
      const region = regionOf(opts?.region);
      const q = new URLSearchParams({ client_id: env("AMAZON_CLIENT_ID"), scope: "advertising::campaign_management", response_type: "code", redirect_uri: redirectUri, state });
      return `${REGIONS[region].login}?${q}`;
    },
    async exchange(params, redirectUri) {
      const region = regionOf(params.get("_region"));
      const t = await tokenRequest(region, { grant_type: "authorization_code", code: params.get("code") ?? "", redirect_uri: redirectUri });
      return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000, region };
    },
  },

  // Access tokens last an hour; refresh a little early.
  async prepare(s) {
    if (s.accessToken && Number(s.expiresAt) > Date.now() + 5 * 60_000) return s;
    const t = await tokenRequest(regionOf(s.region), { grant_type: "refresh_token", refresh_token: String(s.refreshToken) });
    return { ...s, accessToken: t.access_token, refreshToken: t.refresh_token ?? s.refreshToken, expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000 };
  },

  async listAccounts(s) {
    const found = await Promise.all(
      (Object.keys(REGIONS) as Region[]).map(async (region) => {
        const { status, body } = await api<any[]>(s, region, "/v2/profiles");
        if (status !== 200 || !Array.isArray(body)) return [];
        return body
          // Agency profiles only group other accounts; their ads report under each advertiser.
          .filter((p) => p.accountInfo?.type !== "agency")
          .map((p) => ({
            externalId: String(p.profileId),
            name: `${p.accountInfo?.name ?? "Amazon account"} (${p.countryCode})`,
            currency: String(p.currencyCode ?? "USD"),
            timezone: p.timezone ?? null,
            extra: { region, country: String(p.countryCode ?? "") },
          }));
      }),
    );
    return found.flat();
  },

  async fetchDaily(s, account, since, until) {
    const region = regionOf(account.extra?.region);
    const profileId = account.externalId;
    const deadline = Date.now() + POLL_MS;
    const today = until;
    const jobs: Promise<DailyRow[]>[] = [];
    for (const p of PRODUCTS) {
      // Older days than Amazon keeps would only make the report fail.
      const oldest = addDays(today, -(p.retention - 1));
      const from = since < oldest ? oldest : since;
      for (const [a, b] of windows(from, until)) {
        jobs.push(
          (async () => {
            const id = await createReport(s, region, profileId, p, a, b);
            if (!id) return [];
            const rows = await waitAndDownload(s, region, profileId, id, deadline);
            return rows.map((r): DailyRow => {
              const purchases = num(r[p.purchases]);
              return {
                // Prefixed so ids from different ad products never collide.
                campaignId: `${p.key}:${r.campaignId}`,
                campaignName: r.campaignName ?? String(r.campaignId),
                date: String(r.date),
                spend: num(r.cost),
                impressions: num(r.impressions),
                clicks: num(r.clicks),
                conversions: purchases,
                leads: 0,
                purchases,
                messages: 0,
                revenue: num(r[p.sales]),
              };
            });
          })(),
        );
      }
    }
    return (await Promise.all(jobs)).flat();
  },
};
