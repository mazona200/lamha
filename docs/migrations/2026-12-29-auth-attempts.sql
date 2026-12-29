-- Limits password guessing and mass sign-ups (lib/throttle.ts). Only adds a table.
CREATE TABLE IF NOT EXISTS "auth_attempts" (
  "id" serial PRIMARY KEY,
  "key" text NOT NULL,
  "at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "auth_attempts_key_at_idx" ON "auth_attempts" ("key", "at");
