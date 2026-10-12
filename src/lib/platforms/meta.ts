import { AuthError, env, fetchJson, num, type Connector, type DailyRow, type Secrets } from "./types";

const VERSION = process.env.META_API_VERSION ?? "v26.0";
const BASE = `https://graph.facebook.com/${VERSION}`;

// Meta reports the same result under several action types; take the first one
// present so a lead isn't counted twice.
const LEAD_TYPES = ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"];
const PURCHASE_TYPES = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase", "onsite_web_purchase"];
const MESSAGE_TYPES = ["onsite_conversion.messaging_conversation_started_7d"];

type Action = { action_type: string; value: string };

function pick(actions: Action[] | undefined, types: string[]) {
  if (!actions) return 0;
  for (const t of types) {
    const hit = actions.find((a) => a.action_type === t);
    if (hit) return num(hit.value);
  }
  return 0;
}

async function graphPages<T>(url: string): Promise<T[]> {
  const out: T[] = [];
  let next: string | undefined = url;
  while (next) {
    const page: { data: T[]; paging?: { next?: string } } = await graphGet(next);
    out.push(...page.data);
    next = page.paging?.next;
  }
  return out;
}

async function graphGet(url: string) {
  try {
    return await fetchJson(url);
  } catch (e: any) {
    // 190 = invalid/expired token, 200/10 = permission missing.
    const code = e?.body?.error?.code;
    if (code === 190 || code === 200 || code === 10) throw new AuthError(e.message);
    throw e;
  }
}

async function exchangeToken(params: Record<string, string>) {
  return fetchJson<{ access_token: string; expires_in?: number }>(
    `${BASE}/oauth/access_token?${new URLSearchParams({ client_id: env("META_APP_ID"), client_secret: env("META_APP_SECRET"), ...params })}`,
  );
}

export const meta: Connector = {
  platform: "meta",
  label: "Meta (Facebook & Instagram)",
  requiredEnv: ["META_APP_ID", "META_APP_SECRET"],
  isReady: (s) => Boolean(s.accessToken),

  oauth: {
    authorizeUrl(redirectUri, state) {
      const q: Record<string, string> = { client_id: env("META_APP_ID"), redirect_uri: redirectUri, state, response_type: "code" };
      // Facebook Login for Business: a configuration that issues a non-expiring
      // system-user token for the business's ad accounts. Falls back to scopes.
      if (process.env.META_LOGIN_CONFIG_ID) {
        q.config_id = process.env.META_LOGIN_CONFIG_ID;
        q.override_default_response_type = "true";
      } else q.scope = "ads_read,business_management";
      return `https://www.facebook.com/${VERSION}/dialog/oauth?${new URLSearchParams(q)}`;
    },
    async exchange(params, redirectUri) {
      const short = await exchangeToken({ redirect_uri: redirectUri, code: params.get("code") ?? "" });
      const out: Secrets = { accessToken: short.access_token };
      if (short.expires_in) out.expiresAt = Date.now() + short.expires_in * 1000;
      // User tokens: swap for a ~60-day token. System-user tokens don't need it.
      try {
        const long = await exchangeToken({ grant_type: "fb_exchange_token", fb_exchange_token: short.access_token });
        out.accessToken = long.access_token;
        out.expiresAt = long.expires_in ? Date.now() + long.expires_in * 1000 : undefined;
      } catch {}
      return out;
    },
  },

  async prepare(s) {
    if (s.expiresAt && Number(s.expiresAt) < Date.now()) throw new AuthError("Meta access expired. Reconnect Meta.");
    return s;
  },

  async listAccounts(s) {
    const url = `${BASE}/me/adaccounts?fields=account_id,name,currency,timezone_name&limit=200&access_token=${encodeURIComponent(String(s.accessToken))}`;
    const rows = await graphPages<{ account_id: string; name: string; currency: string; timezone_name: string }>(url);
    return rows.map((r) => ({
      externalId: r.account_id,
      name: r.name,
      currency: r.currency,
      timezone: r.timezone_name ?? null,
    }));
  },

  async fetchDaily(s, account, since, until) {
    const params = new URLSearchParams({
      level: "campaign",
      time_increment: "1",
      time_range: JSON.stringify({ since, until }),
      fields: "campaign_id,campaign_name,spend,impressions,inline_link_clicks,actions,action_values",
      limit: "500",
      access_token: String(s.accessToken),
    });
    const rows = await graphPages<any>(`${BASE}/act_${account.externalId}/insights?${params}`);
    return rows.map((r): DailyRow => {
      const leads = pick(r.actions, LEAD_TYPES);
      const purchases = pick(r.actions, PURCHASE_TYPES);
      const messages = pick(r.actions, MESSAGE_TYPES);
      return {
        campaignId: r.campaign_id,
        campaignName: r.campaign_name,
        date: r.date_start,
        spend: num(r.spend),
        impressions: num(r.impressions),
        clicks: num(r.inline_link_clicks),
        leads,
        purchases,
        messages,
        conversions: leads + purchases + messages,
        revenue: pick(r.action_values, PURCHASE_TYPES),
      };
    });
  },
};
