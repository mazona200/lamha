import {
  bigint,
  date,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const PLATFORMS = ["meta", "google", "tiktok", "snapchat"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  // Comma-separated words used to auto-match new ad accounts to this client.
  matchKeywords: text("match_keywords").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One row per platform. Holds the app credentials and the OAuth/system-user
// tokens, encrypted with APP_SECRET (see lib/crypto.ts).
export const connections = pgTable("connections", {
  platform: text("platform").$type<Platform>().primaryKey(),
  secrets: text("secrets").notNull(),
  status: text("status").$type<"connected" | "needs_auth" | "error">().notNull(),
  lastError: text("last_error"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adAccounts = pgTable("ad_accounts", {
  // `${platform}:${externalId}`
  id: text("id").primaryKey(),
  platform: text("platform").$type<Platform>().notNull(),
  externalId: text("external_id").notNull(),
  name: text("name").notNull(),
  currency: text("currency").notNull(),
  timezone: text("timezone"),
  // Platform-specific extras, e.g. the Google Ads manager ID to log in through.
  extra: jsonb("extra").$type<Record<string, string>>().notNull().default({}),
  clientId: integer("client_id").references(() => clients.id, { onDelete: "set null" }),
  firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  lastError: text("last_error"),
});

// Daily, campaign-level performance. Money is stored both in the account's own
// currency and converted to the reporting currency at that day's rate.
export const dailyStats = pgTable(
  "daily_stats",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => adAccounts.id, { onDelete: "cascade" }),
    campaignId: text("campaign_id").notNull(),
    campaignName: text("campaign_name").notNull(),
    date: date("date").notNull(),
    spend: doublePrecision("spend").notNull().default(0),
    spendBase: doublePrecision("spend_base").notNull().default(0),
    impressions: bigint("impressions", { mode: "number" }).notNull().default(0),
    clicks: bigint("clicks", { mode: "number" }).notNull().default(0),
    // "Results": leads + purchases + messages on Meta, conversions elsewhere.
    conversions: doublePrecision("conversions").notNull().default(0),
    leads: doublePrecision("leads").notNull().default(0),
    purchases: doublePrecision("purchases").notNull().default(0),
    messages: doublePrecision("messages").notNull().default(0),
    revenue: doublePrecision("revenue").notNull().default(0),
    revenueBase: doublePrecision("revenue_base").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.accountId, t.campaignId, t.date] }),
    index("daily_stats_date_idx").on(t.date),
  ],
);

// Units of `currency` per 1 unit of the reporting currency, as of `date`.
export const fxRates = pgTable(
  "fx_rates",
  {
    date: date("date").notNull(),
    currency: text("currency").notNull(),
    perBase: doublePrecision("per_base").notNull(),
  },
  (t) => [primaryKey({ columns: [t.date, t.currency] })],
);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"admin" | "client">().notNull(),
  clientId: integer("client_id").references(() => clients.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SyncSummary = {
  platforms: Record<string, { accounts: number; rows: number; error?: string }>;
  accountErrors: { account: string; error: string }[];
  skipped: number;
};

export const syncRuns = pgTable("sync_runs", {
  id: serial("id").primaryKey(),
  trigger: text("trigger").$type<"cron" | "manual">().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").$type<"running" | "ok" | "partial" | "failed">().notNull(),
  summary: jsonb("summary").$type<SyncSummary>(),
});
