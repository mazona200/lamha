-- Actions taken from Lamha (pause / resume campaigns and ads): the audit trail.
-- Additive only. Same result as `npm run db:push` for this change.
CREATE TABLE IF NOT EXISTS "action_log" (
  "id" serial PRIMARY KEY NOT NULL,
  "org_id" integer NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
  "user_id" integer REFERENCES "users"("id") ON DELETE set null,
  "user_name" text NOT NULL,
  "client_id" integer REFERENCES "clients"("id") ON DELETE set null,
  "account_id" text NOT NULL,
  "platform" text NOT NULL,
  "kind" text NOT NULL,
  "target_id" text NOT NULL,
  "target_name" text NOT NULL,
  "action" text NOT NULL,
  "status" text NOT NULL,
  "error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "action_log_org_idx" ON "action_log" ("org_id", "created_at");
