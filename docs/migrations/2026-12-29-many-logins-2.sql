-- Several logins per platform. Step 2, AFTER the new code is live: allows more
-- than one login per platform. (The old code relied on this key.)
ALTER TABLE "connections" DROP CONSTRAINT IF EXISTS "connections_org_id_platform_pk", ADD CONSTRAINT "connections_pkey" PRIMARY KEY ("id");
CREATE INDEX IF NOT EXISTS "connections_org_idx" ON "connections" ("org_id", "platform");
