import { AuthError, fetchJson, num, type Connector, type DiscoveredAccount, type Secrets } from "./types";

const VERSION = process.env.GOOGLE_ADS_API_VERSION ?? "v25";
const BASE = `https://googleads.googleapis.com/${VERSION}`;

async function accessToken(s: Secrets) {
  try {
    const res = await fetchJson<{ access_token: string }>("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: String(s.clientId),
        client_secret: String(s.clientSecret),
        refresh_token: String(s.refreshToken),
        grant_type: "refresh_token",
      }),
    });
    return res.access_token;
  } catch (e: any) {
    throw new AuthError(`Google sign-in expired or was revoked: ${e.message}`);
  }
}

function headers(s: Secrets, token: string, loginCustomerId?: string) {
  const h: Record<string, string> = {
    authorization: `Bearer ${token}`,
    "developer-token": String(s.developerToken),
    "content-type": "application/json",
  };
  if (loginCustomerId) h["login-customer-id"] = loginCustomerId;
  return h;
}

// searchStream returns every row in one response (an array of batches).
async function gaql(s: Secrets, token: string, customerId: string, loginCustomerId: string, query: string) {
  const batches = await fetchJson<{ results?: any[] }[]>(`${BASE}/customers/${customerId}/googleAds:searchStream`, {
    method: "POST",
    headers: headers(s, token, loginCustomerId),
    body: JSON.stringify({ query }),
  });
  return batches.flatMap((b) => b.results ?? []);
}

export const google: Connector = {
  platform: "google",
  label: "Google Ads",
  setupFields: [
    { key: "developerToken", label: "Developer token", secret: true, help: "Manager (MCC) account → Tools → API Center. Needs Basic access." },
    { key: "clientId", label: "OAuth client ID", help: "Google Cloud console → APIs & Services → Credentials → OAuth client (Web application)." },
    { key: "clientSecret", label: "OAuth client secret", secret: true },
  ],
  isReady: (s) => Boolean(s.developerToken && s.clientId && s.clientSecret && s.refreshToken),

  oauth: {
    authorizeUrl(s, redirectUri, state) {
      return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: String(s.clientId),
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/adwords",
        access_type: "offline",
        prompt: "consent",
        state,
      })}`;
    },
    async exchange(s, params, redirectUri) {
      const res = await fetchJson<{ refresh_token?: string }>("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: params.get("code") ?? "",
          client_id: String(s.clientId),
          client_secret: String(s.clientSecret),
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      if (!res.refresh_token) throw new Error("Google did not return a refresh token. Remove the app's access in your Google account and connect again.");
      return { refreshToken: res.refresh_token };
    },
  },

  async listAccounts(s) {
    const token = await accessToken(s);
    const { resourceNames = [] } = await fetchJson<{ resourceNames?: string[] }>(
      `${BASE}/customers:listAccessibleCustomers`,
      { headers: headers(s, token) },
    );
    const found = new Map<string, DiscoveredAccount>();
    for (const rn of resourceNames) {
      const id = rn.split("/")[1];
      let me: any;
      try {
        [me] = await gaql(s, token, id, id, "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.manager FROM customer");
      } catch {
        continue; // cancelled or inaccessible account
      }
      if (!me) continue;
      if (!me.customer.manager) {
        if (!found.has(id))
          found.set(id, { externalId: id, name: me.customer.descriptiveName ?? id, currency: me.customer.currencyCode, timezone: me.customer.timeZone, extra: { loginCustomerId: id } });
        continue;
      }
      // A manager (MCC): every enabled, non-manager account underneath it.
      const children = await gaql(
        s, token, id, id,
        "SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, customer_client.time_zone FROM customer_client WHERE customer_client.manager = false AND customer_client.status = 'ENABLED'",
      );
      for (const c of children) {
        const cid = String(c.customerClient.id);
        found.set(cid, {
          externalId: cid,
          name: c.customerClient.descriptiveName ?? cid,
          currency: c.customerClient.currencyCode,
          timezone: c.customerClient.timeZone,
          extra: { loginCustomerId: id },
        });
      }
    }
    return [...found.values()];
  },

  async fetchDaily(s, account, since, until) {
    const token = await accessToken(s);
    const rows = await gaql(
      s, token, account.externalId, account.extra.loginCustomerId ?? account.externalId,
      `SELECT campaign.id, campaign.name, segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value
       FROM campaign WHERE segments.date BETWEEN '${since}' AND '${until}' AND metrics.impressions > 0`,
    );
    return rows.map((r) => ({
      campaignId: String(r.campaign.id),
      campaignName: r.campaign.name,
      date: r.segments.date,
      spend: num(r.metrics.costMicros) / 1e6,
      impressions: num(r.metrics.impressions),
      clicks: num(r.metrics.clicks),
      conversions: num(r.metrics.conversions),
      leads: 0,
      purchases: 0,
      messages: 0,
      revenue: num(r.metrics.conversionsValue),
    }));
  },
};
