import { and, eq, sql } from "drizzle-orm";
import { addDays } from "./config";
import { adAccounts, clients, dailyStats, getDb, manualEntries, orgs } from "./db";
import { loadConverter } from "./fx";
import { slugify } from "./matching";
import type { DailyRow } from "./platforms/types";
import { saveRows } from "./sync";

export const SUGGESTED_CHANNELS = [
  "Influencers",
  "LinkedIn Ads",
  "X (Twitter) Ads",
  "Pinterest Ads",
  "YouTube (direct)",
  "Programmatic / Display",
  "TV / Radio",
  "Outdoor / Print",
  "Events",
  "CRM / Offline sales",
  "Other",
];

export type ManualInput = {
  clientId: number;
  channel: string;
  campaign: string;
  startDate: string;
  endDate: string;
  currency: string;
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  purchases: number;
  messages: number;
  revenue: number;
  note?: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function validate(i: ManualInput): string | null {
  if (!i.channel.trim()) return "Channel is required.";
  if (!ISO.test(i.startDate) || !ISO.test(i.endDate)) return "Dates must be YYYY-MM-DD.";
  if (i.endDate < i.startDate) return "End date is before start date.";
  if (dayCount(i.startDate, i.endDate) > 366) return "Entries can cover at most a year.";
  for (const k of ["spend", "impressions", "clicks", "leads", "purchases", "messages", "revenue"] as const) {
    if (!Number.isFinite(i[k]) || i[k] < 0) return `${k} must be a positive number.`;
  }
  if (!/^[A-Z]{3}$/.test(i.currency)) return "Currency must be a 3-letter code like EGP.";
  return null;
}

function dayCount(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}

// Spread an entry evenly over its days. Counts are whole numbers with any
// remainder on the last day, so totals match what was typed.
function spread(entryId: number, i: ManualInput): DailyRow[] {
  const n = dayCount(i.startDate, i.endDate);
  const share = (v: number, d: number, whole: boolean) => {
    if (!whole) return v / n;
    const base = Math.floor(v / n);
    return d === n - 1 ? v - base * (n - 1) : base;
  };
  return Array.from({ length: n }, (_, d) => {
    const leads = share(i.leads, d, false);
    const purchases = share(i.purchases, d, false);
    const messages = share(i.messages, d, false);
    return {
      campaignId: `manual-${entryId}`,
      campaignName: i.campaign || i.channel,
      date: addDays(i.startDate, d),
      spend: share(i.spend, d, false),
      impressions: share(i.impressions, d, true),
      clicks: share(i.clicks, d, true),
      leads,
      purchases,
      messages,
      conversions: leads + purchases + messages,
      revenue: share(i.revenue, d, false),
    };
  });
}

async function ensureAccount(orgId: number, clientId: number, channel: string, currency: string) {
  const id = `${orgId}:manual:${clientId}-${slugify(channel)}-${currency.toLowerCase()}`;
  await getDb()
    .insert(adAccounts)
    .values({
      id,
      orgId,
      platform: "manual",
      externalId: `${clientId}-${slugify(channel)}-${currency.toLowerCase()}`,
      name: channel.trim(),
      currency,
      clientId,
      lastSyncedAt: new Date(),
    })
    .onConflictDoNothing();
  return id;
}

export async function addManualEntry(orgId: number, userId: number, input: ManualInput) {
  const db = getDb();
  const [client] = await db.select().from(clients).where(and(eq(clients.id, input.clientId), eq(clients.orgId, orgId)));
  if (!client) throw new Error("Unknown client.");
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  const accountId = await ensureAccount(orgId, client.id, input.channel, input.currency);
  const [entry] = await db
    .insert(manualEntries)
    .values({ ...input, orgId, accountId, campaign: input.campaign || input.channel, note: input.note ?? "", createdBy: userId })
    .returning();
  await saveRows(accountId, input.currency, spread(entry.id, input), await loadConverter(org.currency));
  return entry;
}

export async function deleteManualEntry(orgId: number, id: number) {
  const db = getDb();
  const [entry] = await db.select().from(manualEntries).where(and(eq(manualEntries.id, id), eq(manualEntries.orgId, orgId)));
  if (!entry) return;
  await db.delete(dailyStats).where(and(eq(dailyStats.accountId, entry.accountId), eq(dailyStats.campaignId, `manual-${entry.id}`)));
  await db.delete(manualEntries).where(eq(manualEntries.id, entry.id));
  const [left] = await db.select({ n: sql<number>`count(*)::int` }).from(manualEntries).where(eq(manualEntries.accountId, entry.accountId));
  if (!left?.n) await db.delete(adAccounts).where(eq(adAccounts.id, entry.accountId));
}

// ---------- CSV import ----------

export const CSV_COLUMNS = ["date", "end_date", "client", "channel", "campaign", "spend", "currency", "impressions", "clicks", "leads", "purchases", "messages", "revenue"];

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === ";" || c === "\t") row.push(cell), (cell = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

const n = (v: string | undefined) => {
  const x = parseFloat(String(v ?? "").replace(/[, ]/g, ""));
  return Number.isFinite(x) ? x : 0;
};

export async function importCsv(orgId: number, userId: number, text: string, defaultCurrency: string) {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  if (rows.length < 2) return { imported: 0, errors: ["The file has no data rows."] };
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (name: string) => header.indexOf(name);
  if (col("date") < 0 || col("client") < 0 || col("channel") < 0) {
    return { imported: 0, errors: ["The first row must include at least: date, client, channel."] };
  }
  const db = getDb();
  const existing = await db.select().from(clients).where(eq(clients.orgId, orgId));
  const byName = new Map(existing.map((c) => [c.name.trim().toLowerCase(), c]));
  const errors: string[] = [];
  let imported = 0;

  for (let r = 1; r < rows.length && r <= 5000; r++) {
    const cell = (name: string) => (col(name) >= 0 ? rows[r][col(name)]?.trim() ?? "" : "");
    const clientName = cell("client");
    if (!clientName) {
      errors.push(`Row ${r + 1}: client is empty.`);
      continue;
    }
    let client = byName.get(clientName.toLowerCase());
    if (!client) {
      let slug = slugify(clientName);
      if (existing.some((c) => c.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
      [client] = await db.insert(clients).values({ orgId, name: clientName, slug }).returning();
      existing.push(client);
      byName.set(clientName.toLowerCase(), client);
    }
    const input: ManualInput = {
      clientId: client.id,
      channel: cell("channel"),
      campaign: cell("campaign"),
      startDate: cell("date"),
      endDate: cell("end_date") || cell("date"),
      currency: (cell("currency") || defaultCurrency).toUpperCase(),
      spend: n(cell("spend")),
      impressions: Math.round(n(cell("impressions"))),
      clicks: Math.round(n(cell("clicks"))),
      leads: n(cell("leads")),
      purchases: n(cell("purchases")),
      messages: n(cell("messages")),
      revenue: n(cell("revenue")),
    };
    const problem = validate(input);
    if (problem) {
      errors.push(`Row ${r + 1}: ${problem}`);
      continue;
    }
    try {
      await addManualEntry(orgId, userId, input);
      imported++;
    } catch (e: any) {
      errors.push(`Row ${r + 1}: ${e.message}`);
    }
  }
  return { imported, errors };
}
