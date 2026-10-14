# "Do them all" plan (2026-10-13)
Wave 1 (no approvals): [x] 6 assign alerts  [x] 8 budget planner  [x] 5 invoices  [x] 4 PDF reports (print route; email when provider)
Wave 2: [x] 2 Arabic UI + RTL (all pages, emails, dates; audited at 1280 + 390 px)
Wave 3: [ ] 1 stores true ROAS (Shopify token, Woo keys, Salla/Zid OAuth)  [ ] 7 creative gallery (Meta ad-level)  [ ] 9 benchmarks (industry field, k>=5)
Wave 4: [ ] 10 web push (VAPID)  [ ] 3 WhatsApp Cloud API  [ ] 11 LinkedIn/X/GA4/GSC connectors
Pending from before: email provider (Resend) decision.

## Wave 3 research (stores)
- Shopify: since 2026-01-01 no new admin "legacy custom apps". Support (a) existing shpat_ token, (b) Dev Dashboard app Client ID+secret → POST https://{shop}.myshopify.com/admin/oauth/access_token grant_type=client_credentials → 24h token (refresh). GraphQL Admin API 2025-10: shop{ianaTimezone currencyCode name}; orders(first:250, query:"created_at:>=X created_at:<=Y") {createdAt cancelledAt displayFinancialStatus test totalPriceSet{shopMoney{amount currencyCode}} totalRefundedSet{shopMoney{amount}}}. 60-day limit w/o read_all_orders.
- WooCommerce: GET {url}/wp-json/wc/v3/orders?after=ISO&before=ISO&per_page=100&page=n&status=any, Basic auth ck/cs over HTTPS. status: pending, processing, on-hold, completed, cancelled, refunded, failed; total, currency, date_created (site tz), refunds[].total (negative).
- Salla (OAuth partner app SALLA_CLIENT_ID/SECRET): auth https://accounts.salla.sa/oauth2/auth (scope "offline_access orders.read"), token https://accounts.salla.sa/oauth2/token (14-day access, refresh). GET https://api.salla.dev/admin/v2/orders?from_date=YYYY-MM-DD&to_date=&page=&per_page=30 sequential pages. order: date{date,timezone}, total{amount,currency}, status{slug} (canceled, restored...).
- Zid (OAuth ZID_CLIENT_ID/SECRET): auth https://oauth.zid.sa/oauth/authorize, token POST https://oauth.zid.sa/oauth/token → {access_token (X-Manager-Token), Authorization (Bearer), refresh_token, expires_in 1y}. GET https://api.zid.sa/v1/managers/store/orders?page&per_page<=100&date_from=ISO&date_to=ISO; order_status canceled; payment_status refunded/voided.
