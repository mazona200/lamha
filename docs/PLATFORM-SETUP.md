# Turning on Google, TikTok, Snapchat and Amazon

The connectors are already built (`src/lib/platforms/*.ts`). Each one stays
"Coming soon" on the Connections page until Lamha's own developer app for that
platform exists and its keys are saved. Every step below happens in the
platform's developer site, signed in as the Lamha owner (Mazen or Ali).

After a platform's app is set up, save its keys from this folder (secrets are
typed into the terminal, never pasted into chat):

```bash
bash scripts/connect-platform.sh snapchat   # or tiktok / google / amazon
```

The script stores the keys in Vercel and redeploys. Then open Lamha →
Connections → Connect, and sign in with an account that manages a real ad
account to test it.

## Links every platform asks for

| What | Value |
| --- | --- |
| Website | https://ads-saas-eight.vercel.app |
| Privacy policy | https://ads-saas-eight.vercel.app/privacy |
| Terms | https://ads-saas-eight.vercel.app/terms |
| Data deletion | https://ads-saas-eight.vercel.app/data-deletion |
| Redirect / callback URL | `https://ads-saas-eight.vercel.app/api/connect/<platform>/callback` |

**Get a Lamha domain first if you can** (for example lamha.app). Google's brand
verification needs a domain you can prove you own, which isn't possible for a
`vercel.app` address, and reviewers at TikTok and Amazon trust a real domain
more. If the domain changes later, add the new callback URLs in each app; the
code builds them from whatever address the site is on.

## Recommended order

1. **Snapchat**: no review, works the same day.
2. **TikTok**: short review (a few days).
3. **Google Ads**: needs brand verification, ideally on your own domain.
4. **Amazon Ads**: longest; agencies and tools wait weeks.

---

## 1. Snapchat (same day)

1. Go to Snap Business Manager → **Business Details** → OAuth Apps. You must be
   an Organization Admin to see it.
2. Create an app: name `Lamha`, redirect URI
   `https://ads-saas-eight.vercel.app/api/connect/snapchat/callback`. Accept
   the Snap developer terms.
3. Copy the **Client ID** and **Client Secret**. The secret is shown only once,
   so if it's lost you have to make a new one.
4. Run `bash scripts/connect-platform.sh snapchat`.

Lamha asks for the `snapchat-marketing-api` scope (read campaigns and stats).

## 2. TikTok (a few days)

1. Go to TikTok for Business Developers (business-api.tiktok.com/portal),
   register as a developer, and **Create an app** under the Marketing API.
2. Advertiser redirect URL:
   `https://ads-saas-eight.vercel.app/api/connect/tiktok/callback`.
3. Permissions: tick **Ad Account Management** and **Reporting**. Lamha only
   reads; leave campaign editing off.
4. Describe the use honestly: "Read-only reporting dashboard for marketing
   agencies in the Middle East; shows campaign spend and results to the
   agency and its clients."
5. Submit for review. Once approved, copy the **App ID** and **Secret** and run
   `bash scripts/connect-platform.sh tiktok`.

## 3. Google Ads (days, after brand verification)

Since 10 September 2026, access belongs to the **Google Cloud project**, not a
developer token (the API ignores the token now, so Lamha no longer needs one).

1. Google Cloud Console → create a project `Lamha`.
2. **APIs & Services → Library** → enable **Google Ads API**.
3. **OAuth consent screen**: External, app name `Lamha`, the privacy and terms
   links above, authorized domain = your domain. Add the scope
   `https://www.googleapis.com/auth/adwords`.
4. **Credentials → Create OAuth client ID** → Web application. Authorized
   redirect URI: `https://ads-saas-eight.vercel.app/api/connect/google/callback`.
   Copy the **Client ID** and **Client secret**.
5. **Google Ads API → Overview** in the Cloud Console: complete **brand
   verification**, then apply for **Basic access** (Google says Basic is
   reviewed within minutes once verified). Explorer access (2,880 operations a
   day) may be granted automatically and is enough to start.
6. Run `bash scripts/connect-platform.sh google` (leave the developer token
   empty).

Until the OAuth app itself is verified by Google, only test users you list on
the consent screen (up to 100) can connect, and they see an "unverified app"
warning. That's fine for your own agency while the review runs.

## 4. Amazon Ads (weeks for agencies and tools)

1. developer.amazon.com → **Login with Amazon** → create a security profile
   `Lamha` with the privacy policy link. Under Web settings add:
   - Allowed origin: `https://ads-saas-eight.vercel.app`
   - Allowed return URL: `https://ads-saas-eight.vercel.app/api/connect/amazon/callback`
2. Copy the **Client ID** and **Client Secret**.
3. Apply for Amazon Ads API access (Amazon Ads Partner Network → Advertising
   API) as a **tool provider**, naming the security profile above. You need an
   Amazon Ads account (advertising console, not Seller Central).
4. When Amazon emails the approval, run `bash scripts/connect-platform.sh amazon`.

Lamha asks for `advertising::campaign_management`, the only scope the Ads API
offers; it never writes. When connecting, pick the region the store sells in
(Europe & Middle East covers Egypt, UAE and Saudi).

Note: Amazon's Reporting v3 shuts down on 30 June 2027. The connector has to
move to the new Ads API reporting before then.

## Pausing and resuming from Lamha (Meta)

The Controls page and the pause / resume buttons on creatives are **off by default**. They need Meta's `ads_management` permission, which Meta only grants an app after App Review (Advanced Access).

1. Get `ads_management` approved for the Meta app (or, for a system-user / business-login configuration, add it to the configuration in the Meta dashboard).
2. Set `META_ENABLE_ACTIONS=1` in the deployment. New Meta connections then also ask for `ads_management`.
3. Apply `docs/migrations/2026-11-04-action-log.sql` (the audit trail).
4. Each agency reconnects Meta once and accepts "manage ads". Connections made before that stay read-only and the Controls page says so.

Every change asks for confirmation, is logged with who did it, and can be reversed from the Controls page. Only a pause or a resume is ever sent; budgets and everything else stay untouched. Google, TikTok, Snapchat and Amazon are read-only for now.
