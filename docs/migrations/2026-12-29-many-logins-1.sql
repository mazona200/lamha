-- Several logins per platform (lib/connections.ts). Step 1, BEFORE deploying the
-- code: only adds columns, so the version already running keeps working.
ALTER TABLE "connections" ADD COLUMN IF NOT EXISTS "id" serial;
CREATE UNIQUE INDEX IF NOT EXISTS "connections_id_key" ON "connections" ("id");
ALTER TABLE "connections" ADD COLUMN IF NOT EXISTS "client_id" integer REFERENCES "clients"("id") ON DELETE set null;
ALTER TABLE "ad_accounts" ADD COLUMN IF NOT EXISTS "connection_id" integer REFERENCES "connections"("id") ON DELETE set null;
UPDATE "ad_accounts" a SET "connection_id" = c."id" FROM "connections" c WHERE a."connection_id" IS NULL AND c."org_id" = a."org_id" AND c."platform" = a."platform";
CREATE INDEX IF NOT EXISTS "ad_accounts_connection_idx" ON "ad_accounts" ("connection_id");
