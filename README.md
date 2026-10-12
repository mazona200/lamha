# Dblshot Ads Dashboard

One dashboard for every client's paid ads across Meta, Google Ads, TikTok and Snapchat —
spend, results, cost per result, CTR, CPC, CPM, revenue and ROAS, all converted to EGP.

- **Automatic:** Vercel Cron calls `/api/cron/sync` daily at 04:00 UTC. Each run discovers
  new ad accounts, re-pulls the last 30 days of campaign stats (90 days for new accounts) and
  refreshes exchange rates.
- **Clients:** new accounts are matched to clients by name; accounts that start spending with
  no match get a client created for them. Reassign on *Clients & logins*.
- **Logins:** team logins see everything; client logins see only their own client.

## Setup

1. Platform access — sign in as a team admin and follow the steps on **Connections**.
2. First admin login: `npm run create-admin -- you@dblshot.co "Your Name"` (prints a one-time password).

## Development

```bash
vercel env pull .env.local --yes   # Neon DATABASE_URL, APP_SECRET, CRON_SECRET
npm run db:push                    # apply schema changes in src/lib/db/schema.ts
npm run dev
```

| Env var | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres (Vercel Marketplace) |
| `APP_SECRET` | Signs sessions and encrypts stored platform tokens — don't rotate without reconnecting platforms |
| `CRON_SECRET` | Vercel Cron auth |
| `REPORT_CURRENCY` | Optional, default `EGP` |
| `META_API_VERSION` / `GOOGLE_ADS_API_VERSION` | Optional overrides when the platforms sunset a version (defaults `v26.0` / `v25`) |

## Layout

- `src/lib/platforms/*` — one connector per ad platform (account discovery + daily campaign stats)
- `src/lib/sync.ts` — sync run: discovery, stats upsert, currency conversion, client auto-assign
- `src/lib/queries.ts` — dashboard aggregations
- `src/app/(dash)` — dashboard and admin pages
