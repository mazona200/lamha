import { AuthError, dateWindows, env, fetchJson, num, type Connector, type Secrets } from "./types";

const API = "https://adsapi.snapchat.com/v1";
const TOKEN_URL = "https://accounts.snapchat.com/login/oauth2/access_token";

async function token(body: Record<string, string>) {
  return fetchJson<{ access_token: string; refresh_token?: string; expires_in: number }>(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("SNAP_CLIENT_ID"), client_secret: env("SNAP_CLIENT_SECRET"), ...body }),
  });
}

function get<T = any>(s: Secrets, url: string) {
  return fetchJson<T>(url, { headers: { authorization: `Bearer ${s.accessToken}` } });
}

// Snapchat wants start/end times on local midnight in the account's timezone,
// with the offset written out (e.g. 2026-10-01T00:00:00+03:00).
function localMidnight(date: string, timeZone: string) {
  const probe = new Date(`${date}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(probe);
  const raw = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const offset = raw === "GMT" ? "+00:00" : raw.replace("GMT", "");
  return `${date}T00:00:00${offset}`;
}

function nextDay(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const snapchat: Connector = {
  platform: "snapchat",
  label: "Snapchat Ads",
  requiredEnv: ["SNAP_CLIENT_ID", "SNAP_CLIENT_SECRET"],
  isReady: (s) => Boolean(s.refreshToken),

  oauth: {
    authorizeUrl(redirectUri, state) {
      return `https://accounts.snapchat.com/login/oauth2/authorize?${new URLSearchParams({
        client_id: env("SNAP_CLIENT_ID"),
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "snapchat-marketing-api",
        state,
      })}`;
    },
    async exchange(params, redirectUri) {
      const t = await token({ grant_type: "authorization_code", code: params.get("code") ?? "", redirect_uri: redirectUri });
      return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000 };
    },
  },

  // Access tokens last 30 minutes; refresh before every sync.
  async prepare(s) {
    if (s.accessToken && num(s.expiresAt) - Date.now() > 5 * 60 * 1000) return s;
    try {
      const t = await token({ grant_type: "refresh_token", refresh_token: String(s.refreshToken) });
      return { ...s, accessToken: t.access_token, refreshToken: t.refresh_token ?? s.refreshToken, expiresAt: Date.now() + t.expires_in * 1000 };
    } catch (e: any) {
      throw new AuthError(`Snapchat sign-in expired or was revoked: ${e.message}`);
    }
  },

  async listAccounts(s) {
    const body = await get(s, `${API}/me/organizations?with_ad_accounts=true`);
    return (body.organizations ?? []).flatMap((o: any) =>
      (o.organization.ad_accounts ?? []).map((a: any) => ({
        externalId: a.id,
        name: a.name,
        currency: a.currency,
        timezone: a.timezone ?? null,
      })),
    );
  },

  async fetchDaily(s, account, since, until) {
    const tz = account.timezone ?? "UTC";
    const names = new Map<string, string>();
    const objectives = new Map<string, string>();
    const campaigns = await get(s, `${API}/adaccounts/${account.externalId}/campaigns`);
    for (const c of campaigns.campaigns ?? []) {
      names.set(c.campaign.id, c.campaign.name);
      if (c.campaign.objective) objectives.set(c.campaign.id, String(c.campaign.objective).toUpperCase());
    }

    const out = [];
    for (const [start, end] of dateWindows(since, until, 31)) {
      const q = new URLSearchParams({
        granularity: "DAY",
        breakdown: "campaign",
        fields: "impressions,swipes,spend,conversion_purchases,conversion_purchases_value,conversion_sign_ups",
        start_time: localMidnight(start, tz),
        end_time: localMidnight(nextDay(end), tz),
      });
      const body = await get(s, `${API}/adaccounts/${account.externalId}/stats?${q}`);
      for (const ts of body.timeseries_stats ?? []) {
        for (const c of ts.timeseries_stat?.breakdown_stats?.campaign ?? []) {
          for (const day of c.timeseries ?? []) {
            const st = day.stats ?? {};
            const purchases = num(st.conversion_purchases);
            const signUps = num(st.conversion_sign_ups);
            if (!num(st.spend) && !num(st.impressions)) continue;
            out.push({
              campaignId: c.id,
              campaignName: names.get(c.id) ?? c.id,
              date: String(day.start_time).slice(0, 10),
              spend: num(st.spend) / 1e6, // micro-currency
              impressions: num(st.impressions),
              clicks: num(st.swipes),
              conversions: purchases + signUps,
              leads: signUps,
              purchases,
              messages: 0,
              revenue: num(st.conversion_purchases_value) / 1e6,
            });
          }
        }
      }
    }
    // A "result" is a purchase or sign-up for conversion campaigns. Awareness,
    // traffic and engagement campaigns (or any campaign with no conversion
    // tracking in this window) count swipes instead, so cost per result isn't blank.
    const tracked = new Set(out.filter((r) => r.conversions > 0).map((r) => r.campaignId));
    for (const r of out) {
      const objective = objectives.get(r.campaignId);
      const usesConversions = objective ? CONVERSION_OBJECTIVES.has(objective) : tracked.has(r.campaignId);
      if (!usesConversions) r.conversions = r.clicks;
    }
    return out;
  },
};

const CONVERSION_OBJECTIVES = new Set(["WEB_CONVERSION", "APP_CONVERSION", "LEAD_GENERATION", "CATALOG_SALES", "SALES", "LEADS"]);
