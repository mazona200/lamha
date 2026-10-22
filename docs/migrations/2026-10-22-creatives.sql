-- Creative intelligence: ads and their daily numbers (Meta). Additive only;
-- daily_stats is not touched. Same result as `npm run db:push` for this change.
CREATE TABLE IF NOT EXISTS "ads" (
  "account_id" text NOT NULL REFERENCES "ad_accounts"("id") ON DELETE cascade,
  "ad_id" text NOT NULL,
  "name" text NOT NULL,
  "campaign_id" text,
  "campaign_name" text,
  "format" text DEFAULT 'unknown' NOT NULL,
  "thumbnail_url" text,
  "status" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "ads_account_id_ad_id_pk" PRIMARY KEY ("account_id", "ad_id")
);

CREATE TABLE IF NOT EXISTS "ad_stats" (
  "account_id" text NOT NULL REFERENCES "ad_accounts"("id") ON DELETE cascade,
  "ad_id" text NOT NULL,
  "date" date NOT NULL,
  "spend" double precision DEFAULT 0 NOT NULL,
  "spend_base" double precision DEFAULT 0 NOT NULL,
  "impressions" bigint DEFAULT 0 NOT NULL,
  "clicks" bigint DEFAULT 0 NOT NULL,
  "conversions" double precision DEFAULT 0 NOT NULL,
  "leads" double precision DEFAULT 0 NOT NULL,
  "purchases" double precision DEFAULT 0 NOT NULL,
  "messages" double precision DEFAULT 0 NOT NULL,
  "revenue" double precision DEFAULT 0 NOT NULL,
  "revenue_base" double precision DEFAULT 0 NOT NULL,
  CONSTRAINT "ad_stats_account_id_ad_id_date_pk" PRIMARY KEY ("account_id", "ad_id", "date")
);
CREATE INDEX IF NOT EXISTS "ad_stats_date_idx" ON "ad_stats" ("date");
