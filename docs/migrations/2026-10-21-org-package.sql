-- Build-your-own package (platforms + number of clients). Additive only.
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "package" jsonb;
