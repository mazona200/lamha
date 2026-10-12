import { AuthError, dateWindows, fetchJson, num, type Connector, type Secrets } from "./types";

const BASE = "https://business-api.tiktok.com/open_api/v1.3";

// TikTok returns HTTP 200 with a non-zero `code` on errors.
async function tt<T = any>(path: string, s: Secrets, init?: RequestInit): Promise<T> {
  const body = await fetchJson<{ code: number; message: string; data: T }>(`${BASE}${path}`, {
    ...init,
    headers: { "Access-Token": String(s.accessToken ?? ""), "content-type": "application/json", ...init?.headers },
  });
  if (body.code !== 0) {
    // 40100–40199 are token/permission problems.
    if (body.code >= 40100 && body.code < 40200) throw new AuthError(body.message);
    throw Object.assign(new Error(body.message), { code: body.code });
  }
  return body.data;
}

const FULL_METRICS = ["campaign_name", "spend", "impressions", "clicks", "conversion", "complete_payment", "complete_payment_roas"];
const BASIC_METRICS = ["campaign_name", "spend", "impressions", "clicks", "conversion"];

export const tiktok: Connector = {
  platform: "tiktok",
  label: "TikTok Ads",
  setupFields: [
    { key: "appId", label: "App ID", help: "business-api.tiktok.com → My Apps → your approved app." },
    { key: "appSecret", label: "App secret", secret: true },
  ],
  isReady: (s) => Boolean(s.appId && s.appSecret && s.accessToken),

  oauth: {
    authorizeUrl(s, redirectUri, state) {
      return `https://business-api.tiktok.com/portal/auth?${new URLSearchParams({ app_id: String(s.appId), state, redirect_uri: redirectUri })}`;
    },
    async exchange(s, params) {
      const data = await tt<{ access_token: string }>("/oauth2/access_token/", s, {
        method: "POST",
        body: JSON.stringify({ app_id: s.appId, secret: s.appSecret, auth_code: params.get("auth_code") ?? params.get("code") }),
      });
      return { accessToken: data.access_token };
    },
  },

  async listAccounts(s) {
    const q = new URLSearchParams({ app_id: String(s.appId), secret: String(s.appSecret) });
    const { list } = await tt<{ list: { advertiser_id: string; advertiser_name: string }[] }>(`/oauth2/advertiser/get/?${q}`, s);
    const out = [];
    for (let i = 0; i < list.length; i += 100) {
      const ids = list.slice(i, i + 100).map((a) => a.advertiser_id);
      const info = await tt<any[]>(
        `/advertiser/info/?${new URLSearchParams({ advertiser_ids: JSON.stringify(ids), fields: JSON.stringify(["advertiser_id", "name", "currency", "timezone"]) })}`,
        s,
      );
      for (const a of info) out.push({ externalId: String(a.advertiser_id), name: a.name, currency: a.currency, timezone: a.timezone ?? null });
    }
    return out;
  },

  async fetchDaily(s, account, since, until) {
    const out = [];
    let metrics = FULL_METRICS;
    // Daily breakdowns are limited to 30 days per request.
    for (const [start, end] of dateWindows(since, until, 30)) {
      for (let page = 1, total = 1; page <= total; page++) {
        const q = (m: string[]) =>
          new URLSearchParams({
            advertiser_id: account.externalId,
            report_type: "BASIC",
            data_level: "AUCTION_CAMPAIGN",
            dimensions: JSON.stringify(["campaign_id", "stat_time_day"]),
            metrics: JSON.stringify(m),
            start_date: start,
            end_date: end,
            page: String(page),
            page_size: "1000",
          });
        let data: any;
        try {
          data = await tt(`/report/integrated/get/?${q(metrics)}`, s);
        } catch (e) {
          if (e instanceof AuthError || metrics === BASIC_METRICS) throw e;
          // Purchase metrics aren't available on every account; fall back.
          metrics = BASIC_METRICS;
          data = await tt(`/report/integrated/get/?${q(metrics)}`, s);
        }
        total = data.page_info?.total_page ?? 1;
        for (const r of data.list ?? []) {
          const m = r.metrics;
          const spend = num(m.spend);
          out.push({
            campaignId: String(r.dimensions.campaign_id),
            campaignName: m.campaign_name ?? String(r.dimensions.campaign_id),
            date: String(r.dimensions.stat_time_day).slice(0, 10),
            spend,
            impressions: num(m.impressions),
            clicks: num(m.clicks),
            conversions: num(m.conversion),
            leads: 0,
            purchases: num(m.complete_payment),
            messages: 0,
            revenue: num(m.complete_payment_roas) * spend,
          });
        }
      }
    }
    return out.filter((r) => r.spend > 0 || r.impressions > 0);
  },
};
