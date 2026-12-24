import type { AdFormat } from "../db/schema";
import { AuthError, dateWindows, env, fetchJson, num, type AdMeta, type AdRow, type Connector, type DailyRow, type Manage, type Secrets } from "./types";

const VERSION = process.env.META_API_VERSION ?? "v26.0";
const BASE = `https://graph.facebook.com/${VERSION}`;

// Meta reports the same result under several action types; take the first one
// present so a lead isn't counted twice.
const LEAD_TYPES = ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"];
const PURCHASE_TYPES = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase", "onsite_web_purchase"];
const MESSAGE_TYPES = ["onsite_conversion.messaging_conversation_started_7d"];

// Pausing and resuming from AdNexus needs Meta's ads_management permission (which
// Meta reviews). Off until the deployment opts in.
export const ACTIONS_ENABLED = process.env.META_ENABLE_ACTIONS === "1";

type Action = { action_type: string; value: string };

function pick(actions: Action[] | undefined, types: string[]) {
  if (!actions) return 0;
  for (const t of types) {
    const hit = actions.find((a) => a.action_type === t);
    if (hit) return num(hit.value);
  }
  return 0;
}

function measures(r: any) {
  const leads = pick(r.actions, LEAD_TYPES);
  const purchases = pick(r.actions, PURCHASE_TYPES);
  const messages = pick(r.actions, MESSAGE_TYPES);
  return {
    spend: num(r.spend),
    impressions: num(r.impressions),
    clicks: num(r.inline_link_clicks),
    leads,
    purchases,
    messages,
    conversions: leads + purchases + messages,
    revenue: pick(r.action_values, PURCHASE_TYPES),
  };
}

// Meta says what a creative is in several places; the first that answers wins.
export function creativeFormat(c: any): AdFormat {
  if (!c) return "unknown";
  const story = c.object_story_spec ?? {};
  const feed = c.asset_feed_spec ?? {};
  if (story.link_data?.child_attachments?.length > 1 || story.template_data) return "carousel";
  if (story.video_data || c.video_id || feed.videos?.length) return "video";
  if (story.photo_data || story.link_data?.image_hash || story.link_data?.picture || feed.images?.length || c.image_url || c.image_hash) return "image";
  const type = String(c.object_type ?? "").toUpperCase();
  if (type === "VIDEO") return "video";
  if (type === "PHOTO") return "image";
  return "unknown";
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
      } else q.scope = ACTIONS_ENABLED ? "ads_read,ads_management,business_management" : "ads_read,business_management";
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
      // Which permissions came back, so the dashboard knows whether it may pause things.
      // "unknown" (the probe failed, or a business-login token reports none): allowed to try.
      try {
        const perms = await graphGet(`${BASE}/me/permissions?access_token=${encodeURIComponent(String(out.accessToken))}`);
        const granted = (perms.data ?? []).filter((p: any) => p.status === "granted").map((p: any) => p.permission);
        out.scopes = granted.length ? granted.join(",") : "unknown";
      } catch {
        out.scopes = "unknown";
      }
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
    return rows.map((r): DailyRow => ({
      campaignId: r.campaign_id,
      campaignName: r.campaign_name,
      date: r.date_start,
      ...measures(r),
    }));
  },

  async fetchAds(s, account, since, until, known) {
    const token = String(s.accessToken);
    const rows: AdRow[] = [];
    // Ad-level days are many more rows than campaign-level ones: 30-day windows.
    for (const [from, to] of dateWindows(since, until, 30)) {
      const params = new URLSearchParams({
        level: "ad",
        time_increment: "1",
        time_range: JSON.stringify({ since: from, until: to }),
        fields: "ad_id,ad_name,campaign_id,campaign_name,spend,impressions,inline_link_clicks,actions,action_values",
        limit: "500",
        access_token: token,
      });
      const page = await graphPages<any>(`${BASE}/act_${account.externalId}/insights?${params}`);
      for (const r of page) {
        rows.push({ adId: r.ad_id, adName: r.ad_name ?? r.ad_id, campaignId: r.campaign_id ?? null, campaignName: r.campaign_name ?? null, date: r.date_start, ...measures(r) });
      }
    }

    // Creatives: new ads, and the ones still spending (their image links expire).
    const recent = new Date(Date.parse(`${until}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
    const names = new Map<string, string>();
    const want = new Set<string>();
    for (const r of rows) {
      names.set(r.adId, r.adName);
      if (!known.has(r.adId) || (r.date >= recent && r.spend > 0)) want.add(r.adId);
    }
    const ads = new Map<string, AdMeta>([...names].map(([adId, name]) => [adId, { adId, name, format: "unknown", thumbnailUrl: null, status: null }]));
    const ids = [...want];
    const creative = "id,name,effective_status,creative{thumbnail_url,image_url,image_hash,video_id,object_type,object_story_spec,asset_feed_spec}";
    // Meta returns 64px thumbnails unless asked; fall back to the plain request
    // if the sized one is refused, and never fail the sync over pictures.
    const sized = creative.replace("creative{", "creative.thumbnail_width(480).thumbnail_height(480){");
    for (let i = 0; i < ids.length; i += 25) {
      const chunk = ids.slice(i, i + 25);
      let body: Record<string, any> | null = null;
      for (const fields of [sized, creative]) {
        try {
          body = await graphGet(`${BASE}/?${new URLSearchParams({ ids: chunk.join(","), fields, access_token: token })}`);
          break;
        } catch (e) {
          if (e instanceof AuthError) throw e;
        }
      }
      if (!body) continue;
      for (const [adId, a] of Object.entries<any>(body)) {
        const c = a?.creative;
        ads.set(adId, {
          adId,
          name: a?.name ?? names.get(adId) ?? adId,
          format: creativeFormat(c),
          thumbnailUrl: c?.thumbnail_url ?? c?.image_url ?? null,
          status: a?.effective_status ?? null,
        });
      }
    }
    return { rows, ads: [...ads.values()] };
  },

  manage: metaManage(),
};

function metaManage(): Manage {
  const token = (s: Secrets) => String(s.accessToken);
  return {
    allowed: (s) => ACTIONS_ENABLED && (s.scopes === "unknown" || String(s.scopes ?? "").split(",").includes("ads_management")),
    async setStatus(s, target, to) {
      // A change, not a read: no repeating after a server error (only after throttling).
      const res = await fetchJson<{ success?: boolean }>(`${BASE}/${encodeURIComponent(target.id)}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ status: to === "paused" ? "PAUSED" : "ACTIVE", access_token: token(s) }),
      });
      if (res.success === false) throw new Error("Meta did not accept the change.");
    },
    async statuses(s, _kind, ids) {
      const out = new Map<string, string>();
      for (let i = 0; i < ids.length; i += 50) {
        const chunk = ids.slice(i, i + 50);
        const body = await graphGet(`${BASE}/?${new URLSearchParams({ ids: chunk.join(","), fields: "effective_status", access_token: token(s) })}`);
        for (const [id, v] of Object.entries<any>(body)) if (v?.effective_status) out.set(id, v.effective_status);
      }
      return out;
    },
  };
}
