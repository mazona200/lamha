-- True ROAS: online stores and their daily orders. Additive only.
CREATE TABLE IF NOT EXISTS "stores" (
  "id" serial PRIMARY KEY NOT NULL,
  "org_id" integer NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
  "client_id" integer NOT NULL REFERENCES "clients"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "name" text NOT NULL,
  "domain" text NOT NULL,
  "currency" text NOT NULL,
  "timezone" text,
  "secrets" text NOT NULL,
  "status" text DEFAULT 'connected' NOT NULL,
  "last_error" text,
  "last_synced_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "stores_org_idx" ON "stores" ("org_id");
CREATE UNIQUE INDEX IF NOT EXISTS "stores_org_kind_domain" ON "stores" ("org_id", "kind", "domain");

CREATE TABLE IF NOT EXISTS "store_daily" (
  "store_id" integer NOT NULL REFERENCES "stores"("id") ON DELETE cascade,
  "date" date NOT NULL,
  "orders" integer DEFAULT 0 NOT NULL,
  "cancelled" integer DEFAULT 0 NOT NULL,
  "revenue" double precision DEFAULT 0 NOT NULL,
  "lost" double precision DEFAULT 0 NOT NULL,
  "revenue_base" double precision DEFAULT 0 NOT NULL,
  "lost_base" double precision DEFAULT 0 NOT NULL,
  CONSTRAINT "store_daily_store_id_date_pk" PRIMARY KEY ("store_id", "date")
);
