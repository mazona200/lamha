-- Value ledger, client approvals and prospect audits. Additive only.
CREATE TABLE IF NOT EXISTS "catches" (
  "id" serial PRIMARY KEY NOT NULL,
  "org_id" integer NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
  "client_id" integer REFERENCES "clients"("id") ON DELETE cascade,
  "key" text NOT NULL,
  "tone" text NOT NULL,
  "title" text NOT NULL,
  "detail" text,
  "value" double precision DEFAULT 0 NOT NULL,
  "basis" text,
  "detected_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  "resolved_at" timestamp with time zone
);
CREATE INDEX IF NOT EXISTS "catches_org_detected_idx" ON "catches" ("org_id", "detected_at");
CREATE INDEX IF NOT EXISTS "catches_org_open_idx" ON "catches" ("org_id", "key", "resolved_at");

CREATE TABLE IF NOT EXISTS "approvals" (
  "id" serial PRIMARY KEY NOT NULL,
  "org_id" integer NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
  "client_id" integer NOT NULL REFERENCES "clients"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "title" text NOT NULL,
  "details" text DEFAULT '' NOT NULL,
  "amount" double precision,
  "link" text,
  "status" text DEFAULT 'pending' NOT NULL,
  "comment" text,
  "created_by" integer REFERENCES "users"("id") ON DELETE set null,
  "decided_by" integer REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "decided_at" timestamp with time zone
);
CREATE INDEX IF NOT EXISTS "approvals_org_client_idx" ON "approvals" ("org_id", "client_id", "created_at");

CREATE TABLE IF NOT EXISTS "audits" (
  "id" serial PRIMARY KEY NOT NULL,
  "org_id" integer NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
  "token" text NOT NULL,
  "prospect" text NOT NULL,
  "currency" text NOT NULL,
  "inputs" jsonb NOT NULL,
  "whatsapp" text,
  "email" text,
  "note" text DEFAULT '' NOT NULL,
  "views" integer DEFAULT 0 NOT NULL,
  "created_by" integer REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "audits_token" ON "audits" ("token");
CREATE INDEX IF NOT EXISTS "audits_org_idx" ON "audits" ("org_id");
