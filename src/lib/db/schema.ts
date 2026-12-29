import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex, type AnyPgColumn } from "drizzle-orm/pg-core";

export const PLATFORMS = ["meta", "google", "tiktok", "snapchat", "amazon"] as const;
export type Platform = (typeof PLATFORMS)[number];
// Where an ad account's numbers come from: a connected platform, or entered by hand.
// Delivery-app ad portals with no public API: their reports are imported from
// the portal's CSV/Excel export (lib/marketplace.ts). "Orders" are stored as
// purchases and the sales they brought as revenue.
export const MARKETPLACES = ["talabat", "hungerstation", "noonminutes"] as const;
export type Marketplace = (typeof MARKETPLACES)[number];
export const SOURCES = [...PLATFORMS, ...MARKETPLACES, "manual"] as const;
export type Source = (typeof SOURCES)[number];

// An agency workspace. Everything below belongs to exactly one org.
export const orgs = pgTable("orgs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  // Reporting currency and the timezone "today" is computed in.
  currency: text("currency").notNull().default("EGP"),
  timezone: text("timezone").notNull().default("Africa/Cairo"),
  // "custom" once a package is picked (see `package`); "beta" = before packages existed.
  plan: text("plan").notNull().default("beta"),
  // Platforms and number of clients picked at sign-up or in Settings (lib/plans.ts).
  package: jsonb("package").$type<import("../plans").Package>(),
  // White-label: accent colour (#rrggbb) and a small logo stored as a data URL.
  brandColor: text("brand_color"),
  // Font, corners, density, effects, background, numbers, sidebar (lib/branding.ts).
  style: jsonb("style").$type<Partial<import("../branding").DesignStyle>>(),
  // "dark" (futuristic default), "light", or "auto" (follow the device).
  theme: text("theme").$type<import("../branding").Theme>().notNull().default("auto"),
  // Dashboard layout chosen under "Customize" (see lib/layout.ts); null = defaults.
  layout: jsonb("layout").$type<import("../layout").Layout>(),
  logo: text("logo"),
  // Agency details printed on invoices (legal name, address, tax ID, bank).
  billing: jsonb("billing").$type<Billing>(),
  // Default interface language for everyone without their own choice (client logins too).
  lang: text("lang").$type<import("../i18n").Lang>().notNull().default("en"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  // When a background refresh was last started (claimed atomically, see lib/autoRefresh.ts).
  refreshClaimedAt: timestamp("refresh_claimed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clients = pgTable(
  "clients",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    // Comma-separated words used to auto-match new ad accounts to this client.
    matchKeywords: text("match_keywords").notNull().default(""),
    // What a "result" means for this client: every conversion, or one kind.
    resultType: text("result_type").$type<"all" | "leads" | "purchases" | "messages">().notNull().default("all"),
    // Monthly ad budget (reporting currency) for pacing; agency fee for profit view.
    monthlyBudget: doublePrecision("monthly_budget"),
    monthlyFee: doublePrecision("monthly_fee"),
    feePercent: doublePrecision("fee_percent"),
    // Goals: target cost per result and target ROAS (null = no goal set).
    targetCpr: doublePrecision("target_cpr"),
    targetRoas: doublePrecision("target_roas"),
    // Client contact for WhatsApp sharing, digits with country code (e.g. 201001234567).
    whatsapp: text("whatsapp"),
    // Default dashboard for this client's page and logins (PersonalLayout); null = workspace default.
    layout: jsonb("layout").$type<import("../layout").PersonalLayout>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("clients_org_slug").on(t.orgId, t.slug)],
);

// One row per org and platform: that org's OAuth tokens, encrypted with
// APP_SECRET (see lib/crypto.ts). The platform apps themselves are ours (env).
export const connections = pgTable(
  "connections",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    platform: text("platform").$type<Platform>().notNull(),
    secrets: text("secrets").notNull(),
    status: text("status").$type<"connected" | "needs_auth" | "error">().notNull(),
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    // Set when the login belongs to one client: its ad accounts go to them.
    clientId: integer("client_id").references((): AnyPgColumn => clients.id, { onDelete: "set null" }),
  },
  (t) => [index("connections_org_idx").on(t.orgId, t.platform)],
);

export const adAccounts = pgTable(
  "ad_accounts",
  {
    // `${orgId}:${platform}:${externalId}` — two agencies can share an ad account.
    id: text("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    platform: text("platform").$type<Source>().notNull(),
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
    // The login this account is read through (null: manual data, or disconnected).
    connectionId: integer("connection_id").references(() => connections.id, { onDelete: "set null" }),
  },
  (t) => [index("ad_accounts_org_idx").on(t.orgId), index("ad_accounts_connection_idx").on(t.connectionId)],
);

// Daily, campaign-level performance. Money is stored in the account's own
// currency and converted to the org's reporting currency at that day's rate.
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

// ---------- creative intelligence ----------

export const AD_FORMATS = ["image", "video", "carousel", "unknown"] as const;
export type AdFormat = (typeof AD_FORMATS)[number];

// One row per ad (Meta for now): what it is and what it looks like. Refreshed
// every sync; thumbnail URLs are signed by Meta and expire, so they are re-read.
export const ads = pgTable(
  "ads",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => adAccounts.id, { onDelete: "cascade" }),
    adId: text("ad_id").notNull(),
    name: text("name").notNull(),
    campaignId: text("campaign_id"),
    campaignName: text("campaign_name"),
    format: text("format").$type<AdFormat>().notNull().default("unknown"),
    thumbnailUrl: text("thumbnail_url"),
    // Meta's effective_status (ACTIVE, PAUSED, ...), when known.
    status: text("status"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.adId] })],
);

// Daily numbers per ad, same columns and meaning as daily_stats (kept apart so
// campaign totals never double count).
export const adStats = pgTable(
  "ad_stats",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => adAccounts.id, { onDelete: "cascade" }),
    adId: text("ad_id").notNull(),
    date: date("date").notNull(),
    spend: doublePrecision("spend").notNull().default(0),
    spendBase: doublePrecision("spend_base").notNull().default(0),
    impressions: bigint("impressions", { mode: "number" }).notNull().default(0),
    clicks: bigint("clicks", { mode: "number" }).notNull().default(0),
    conversions: doublePrecision("conversions").notNull().default(0),
    leads: doublePrecision("leads").notNull().default(0),
    purchases: doublePrecision("purchases").notNull().default(0),
    messages: doublePrecision("messages").notNull().default(0),
    revenue: doublePrecision("revenue").notNull().default(0),
    revenueBase: doublePrecision("revenue_base").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.adId, t.date] }), index("ad_stats_date_idx").on(t.date)],
);

// Units of `currency` per 1 USD, as of `date`. Shared by all orgs.
export const fxRates = pgTable(
  "fx_rates",
  {
    date: date("date").notNull(),
    currency: text("currency").notNull(),
    perUsd: doublePrecision("per_usd").notNull(),
  },
  (t) => [primaryKey({ columns: [t.date, t.currency] })],
);

// Numbers typed in or imported by hand (influencers, LinkedIn, offline media,
// CRM sales...). Each entry is spread evenly over its days into daily_stats
// under campaign id `manual-<id>`, on a per-client "manual" ad account.
export const manualEntries = pgTable(
  "manual_entries",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull().references(() => adAccounts.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(),
    campaign: text("campaign").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    currency: text("currency").notNull(),
    spend: doublePrecision("spend").notNull().default(0),
    impressions: bigint("impressions", { mode: "number" }).notNull().default(0),
    clicks: bigint("clicks", { mode: "number" }).notNull().default(0),
    leads: doublePrecision("leads").notNull().default(0),
    purchases: doublePrecision("purchases").notNull().default(0),
    messages: doublePrecision("messages").notNull().default(0),
    revenue: doublePrecision("revenue").notNull().default(0),
    note: text("note").notNull().default(""),
    createdBy: integer("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("manual_entries_org_idx").on(t.orgId, t.startDate)],
);

// Notes pinned to a date on the charts ("new creative launched"). clientId null
// = agency-wide. Client logins only see notes marked visibleToClient.
export const notes = pgTable(
  "notes",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    clientId: integer("client_id").references(() => clients.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    text: text("text").notNull(),
    visibleToClient: boolean("visible_to_client").notNull().default(true),
    createdBy: integer("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notes_org_date_idx").on(t.orgId, t.date)],
);

// One row per AI request, for per-person rate limits and usage reporting.
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    userId: integer("user_id").notNull(),
    kind: text("kind").$type<"analyst" | "summary">().notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_requests_user_at_idx").on(t.userId, t.at)],
);

export type Role = "owner" | "admin" | "client";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<Role>().notNull(),
  // Client logins see only this client.
  clientId: integer("client_id").references(() => clients.id, { onDelete: "cascade" }),
  // This person's own dashboard layout (lib/layout.ts PersonalLayout); null = workspace default.
  layout: jsonb("layout").$type<import("../layout").PersonalLayout>(),
  // This person's own look; any field left null follows the workspace design.
  design: jsonb("design").$type<{ theme: import("../branding").Theme | null; color: string | null; style?: Partial<import("../branding").DesignStyle> }>(),
  // Morning summary email after the daily sync.
  digest: boolean("digest").notNull().default(false),
  // Interface language; null follows the workspace.
  lang: text("lang").$type<import("../i18n").Lang>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Billing = { legalName?: string; address?: string; taxId?: string; bank?: string; footer?: string; taxPercent?: number; dueDays?: number };

// Who did what with a "Needs attention" item. The latest row for a key is its
// state: assigned to someone, done (hidden for a few days) or reopened.
export const alertActions = pgTable(
  "alert_actions",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    // Snapshot of the alert as it read when acted on (for the history).
    title: text("title").notNull(),
    client: text("client"),
    action: text("action").$type<"assign" | "done" | "reopen">().notNull(),
    assigneeId: integer("assignee_id").references(() => users.id, { onDelete: "set null" }),
    byUserId: integer("by_user_id").references(() => users.id, { onDelete: "set null" }),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("alert_actions_org_key_idx").on(t.orgId, t.key, t.at)],
);

export type InvoiceLine = { label: string; amount: number };

export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    clientId: integer("client_id").references(() => clients.id, { onDelete: "set null" }),
    clientName: text("client_name").notNull(),
    number: text("number").notNull(),
    periodFrom: date("period_from").notNull(),
    periodTo: date("period_to").notNull(),
    currency: text("currency").notNull(),
    lines: jsonb("lines").$type<InvoiceLine[]>().notNull(),
    taxPercent: doublePrecision("tax_percent").notNull().default(0),
    total: doublePrecision("total").notNull(),
    status: text("status").$type<"draft" | "sent" | "paid">().notNull().default("draft"),
    issuedAt: date("issued_at").notNull(),
    dueAt: date("due_at").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("invoices_org_number").on(t.orgId, t.number)],
);

export type SyncSummary = {
  platforms: Record<string, { accounts: number; rows: number; error?: string }>;
  accountErrors: { account: string; error: string }[];
  skipped: number;
};

export const syncRuns = pgTable(
  "sync_runs",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    // "auto": a light refresh started when someone opens a stale dashboard.
    trigger: text("trigger").$type<"cron" | "manual" | "auto">().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").$type<"running" | "ok" | "partial" | "failed">().notNull(),
    summary: jsonb("summary").$type<SyncSummary>(),
  },
  (t) => [index("sync_runs_org_idx").on(t.orgId, t.startedAt)],
);

// ---------- online stores (true ROAS) ----------

export const STORE_KINDS = ["shopify", "woocommerce", "salla", "zid", "talabat", "hungerstation"] as const;
export type StoreKind = (typeof STORE_KINDS)[number];

// A client's online store. Its orders are what the ads actually sold, after
// cancellations and returns (cash on delivery is the norm in MENA, so the gap
// between "purchases" the ad platforms report and kept orders is large).
// Credentials are encrypted with APP_SECRET like ad-platform tokens.
export const stores = pgTable(
  "stores",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
    kind: text("kind").$type<StoreKind>().notNull(),
    name: text("name").notNull(),
    // myshopify.com domain, WooCommerce site URL, the Salla/Zid store id, or
    // "chainId:branch,branch" for Talabat and HungerStation.
    domain: text("domain").notNull(),
    currency: text("currency").notNull(),
    timezone: text("timezone"),
    secrets: text("secrets").notNull(),
    status: text("status").$type<"connected" | "needs_auth" | "error">().notNull().default("connected"),
    lastError: text("last_error"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stores_org_idx").on(t.orgId), uniqueIndex("stores_org_kind_domain").on(t.orgId, t.kind, t.domain)],
);

// Orders per store and local day. Money in the store's currency, plus the
// org's reporting currency (…Base) at that day's rate.
export const storeDaily = pgTable(
  "store_daily",
  {
    storeId: integer("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    orders: integer("orders").notNull().default(0),
    // Cancelled (including failed delivery on COD) — never paid for.
    cancelled: integer("cancelled").notNull().default(0),
    revenue: doublePrecision("revenue").notNull().default(0),
    // Value of cancelled orders plus refunds/returns on the rest.
    lost: doublePrecision("lost").notNull().default(0),
    revenueBase: doublePrecision("revenue_base").notNull().default(0),
    lostBase: doublePrecision("lost_base").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.date] })],
);

// ---------- value ledger ----------

// Every issue Pace flagged, kept after it's fixed, so an agency can show a
// client what was caught and roughly what was at stake. One open row per key;
// it closes (resolvedAt) when the issue stops showing up.
export const catches = pgTable(
  "catches",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    clientId: integer("client_id").references(() => clients.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    tone: text("tone").$type<"bad" | "warn">().notNull(),
    title: text("title").notNull(),
    detail: text("detail"),
    // Estimated money at stake in the org's reporting currency, and how it was worked out.
    value: doublePrecision("value").notNull().default(0),
    basis: text("basis"),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("catches_org_detected_idx").on(t.orgId, t.detectedAt), index("catches_org_open_idx").on(t.orgId, t.key, t.resolvedAt)],
);

// ---------- client approvals ----------

// The agency asks, the client decides in their login: budget changes, new
// creatives, campaigns. Every decision stays as a record.
export const approvals = pgTable(
  "approvals",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"budget" | "creative" | "campaign" | "other">().notNull(),
    title: text("title").notNull(),
    details: text("details").notNull().default(""),
    // Reporting currency, e.g. the new monthly budget.
    amount: doublePrecision("amount"),
    link: text("link"),
    status: text("status").$type<"pending" | "approved" | "rejected" | "withdrawn">().notNull().default("pending"),
    // The client's note with their decision.
    comment: text("comment"),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    decidedBy: integer("decided_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [index("approvals_org_client_idx").on(t.orgId, t.clientId, t.createdAt)],
);

// ---------- prospect audits ----------

export type AuditInputs = {
  spend: number; // monthly ad spend
  results: number; // monthly results of `resultType`
  resultType: "purchases" | "leads" | "messages";
  revenue: number | null; // monthly sales from ads, if known
  returnRate: number | null; // 0–1, cancelled/returned share of orders (COD)
  platforms: string[];
};

// A shareable audit page an agency makes for a prospect (/a/<token>): the
// prospect's numbers against the agency's own portfolio, with findings.
export const audits = pgTable(
  "audits",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    prospect: text("prospect").notNull(),
    currency: text("currency").notNull(),
    inputs: jsonb("inputs").$type<AuditInputs>().notNull(),
    // How the prospect reaches the agency from the page.
    whatsapp: text("whatsapp"),
    email: text("email"),
    note: text("note").notNull().default(""),
    views: integer("views").notNull().default(0),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("audits_token").on(t.token), index("audits_org_idx").on(t.orgId)],
);

// ---------- actions taken from Pace ----------

export const ACTION_KINDS = ["campaign", "ad"] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

// Every change Pace makes in an ad platform (pause / resume), who made it and
// whether it went through. Kept even when it fails, and after the ad account is
// removed, so the trail never disappears.
export const actionLog = pgTable(
  "action_log",
  {
    id: serial("id").primaryKey(),
    orgId: integer("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    // Name as it was at the time.
    userName: text("user_name").notNull(),
    clientId: integer("client_id").references(() => clients.id, { onDelete: "set null" }),
    accountId: text("account_id").notNull(),
    platform: text("platform").$type<Platform>().notNull(),
    kind: text("kind").$type<ActionKind>().notNull(),
    targetId: text("target_id").notNull(),
    targetName: text("target_name").notNull(),
    action: text("action").$type<"pause" | "resume">().notNull(),
    status: text("status").$type<"done" | "failed">().notNull(),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("action_log_org_idx").on(t.orgId, t.createdAt)],
);

// Recent sign-in and sign-up attempts (lib/throttle.ts). Keys are hashes.
export const authAttempts = pgTable(
  "auth_attempts",
  {
    id: serial("id").primaryKey(),
    key: text("key").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_attempts_key_at_idx").on(t.key, t.at)],
);
