// Talabat, HungerStation and Noon Minutes have no public ads API, so agencies
// bring their numbers in from the portal's CSV/Excel export. Exports differ by
// portal, market and language, so columns are recognised by name (English and
// Arabic), shown for confirmation, and imported as daily campaign rows.
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { addDays } from "./config";
import { adAccounts, clients, getDb, orgs, type Marketplace } from "./db";
import { loadConverter } from "./fx";
import { matchClient, slugify } from "./matching";
import { parseCsv } from "./manual";
import type { DailyRow } from "./platforms/types";
import { saveRows } from "./sync";

export const MARKET_LABEL: Record<Marketplace, string> = {
  talabat: "Talabat",
  hungerstation: "HungerStation",
  noonminutes: "Noon Minutes",
};

export const MAX_FILE_BYTES = 4_000_000;
const MAX_ROWS = 20_000;
const MAX_SPREAD_DAYS = 366;

export const FIELDS = ["date", "endDate", "campaign", "spend", "impressions", "clicks", "orders", "revenue", "currency", "client"] as const;
export type Field = (typeof FIELDS)[number];
// Column index per field; absent = not in the file.
export type Mapping = Partial<Record<Field, number>>;
export type Table = { headers: string[]; rows: string[][] };

export const FIELD_LABEL: Record<Field, string> = {
  date: "Date",
  endDate: "End date",
  campaign: "Campaign",
  spend: "Ad spend",
  impressions: "Impressions",
  clicks: "Clicks",
  orders: "Orders",
  revenue: "Sales",
  currency: "Currency",
  client: "Client / restaurant",
};

// Header names (letters and digits only, lower-cased) each field is known by.
const SYNONYMS: Record<Field, string[]> = {
  spend: ["adspend", "spend", "totalspend", "amountspent", "budgetspent", "adcost", "cost", "totalcost", "مصروفات", "الانفاق", "الإنفاق", "التكلفة", "المصروف", "الصرف"],
  revenue: ["adsales", "attributedsales", "salesfromads", "adrevenue", "attributedrevenue", "adgmv", "revenue", "sales", "gmv", "ordervalue", "totalsales", "orderrevenue", "المبيعات", "الايرادات", "الإيرادات", "قيمةالطلبات"],
  orders: ["adorders", "attributedorders", "ordersfromads", "orders", "totalorders", "conversions", "purchases", "الطلبات", "طلبات", "عددالطلبات"],
  impressions: ["impressions", "impression", "adviews", "views", "مراتالظهور", "الظهور", "مرات الظهور"],
  clicks: ["clicks", "adclicks", "taps", "visits", "storevisits", "النقرات", "نقرات"],
  campaign: ["campaignname", "campaign", "adname", "adgroup", "adgroupname", "promotion", "promotionname", "sponsoredlisting", "listing", "placement", "الحملة", "اسمالحملة"],
  date: ["date", "day", "reportdate", "orderdate", "startdate", "datefrom", "from", "period", "التاريخ", "تاريخ", "اليوم"],
  endDate: ["enddate", "dateto", "to", "until", "تاريخالانتهاء"],
  currency: ["currency", "العملة"],
  client: ["client", "clientname", "brand", "brandname", "restaurant", "restaurantname", "vendor", "vendorname", "merchant", "merchantname", "store", "storename", "outlet", "account", "accountname", "المطعم", "المتجر", "العلامةالتجارية"],
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, "");

// Match each field to a column: exact name first, then a name that contains a
// known one. A column is used once; the more specific fields pick first.
export function guessMapping(headers: string[]): Mapping {
  const cols = headers.map(norm);
  const taken = new Set<number>();
  const mapping: Mapping = {};
  const order: Field[] = ["endDate", "date", "spend", "revenue", "orders", "impressions", "clicks", "campaign", "currency", "client"];
  for (const pass of ["exact", "contains"] as const) {
    for (const f of order) {
      if (mapping[f] !== undefined) continue;
      for (const syn of SYNONYMS[f].map(norm)) {
        const i = cols.findIndex((c, idx) => !taken.has(idx) && c && (pass === "exact" ? c === syn : syn.length >= 4 && c.includes(syn)));
        if (i >= 0) {
          mapping[f] = i;
          taken.add(i);
          break;
        }
      }
    }
  }
  return mapping;
}

// Portal exports often start with a title or filter lines; the header is the
// early row that looks most like one.
function findHeader(rows: string[][]) {
  let best = { index: 0, score: -1 };
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    if (rows[i].filter((c) => c.trim()).length < 2) continue;
    const score = Object.keys(guessMapping(rows[i])).length;
    if (score > best.score) best = { index: i, score };
  }
  return best.index;
}

function decode(buf: Buffer): string {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.toString("utf16le").replace(/^﻿/, "");
  return buf.toString("utf8").replace(/^﻿/, "");
}

const isXlsx = (buf: Buffer, name: string) => /\.xlsx$/i.test(name) || (buf[0] === 0x50 && buf[1] === 0x4b);

function cellText(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

export async function parseTable(buf: Buffer, name: string): Promise<Table> {
  let raw: string[][];
  if (isXlsx(buf, name)) {
    const { readSheet } = await import("read-excel-file/node");
    raw = (await readSheet(buf)).map((r) => r.map(cellText));
  } else if (/\.xls$/i.test(name)) {
    throw new Error("Old .xls files aren't supported. Save the report as .xlsx or .csv and upload that.");
  } else {
    raw = parseCsv(decode(buf));
  }
  raw = raw.filter((r) => r.some((c) => c.trim()));
  if (raw.length < 2) throw new Error("The file has no data rows.");
  const h = findHeader(raw);
  return { headers: raw[h].map((c) => c.trim()), rows: raw.slice(h + 1) };
}

export function guessMarketplace(fileName: string, headers: string[]): Marketplace | null {
  const s = `${fileName} ${headers.join(" ")}`.toLowerCase();
  // Not "طلبات": Talabat's Arabic name is also the Arabic word for "orders".
  if (/talabat/.test(s)) return "talabat";
  if (/hunger|هنقرستيشن/.test(s)) return "hungerstation";
  if (/noon|نون|minutes/.test(s)) return "noonminutes";
  return null;
}

// ---------- values ----------

const toWestern = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

// "EGP 1,234.50", "1.234,50", "٣٬٤٠٠", "12%" → a number; anything else → 0.
export function toNumber(v: string | undefined): number {
  let s = toWestern(String(v ?? "")).replace(/[٬\s]/g, "").replace(/[^\d.,-]/g, "");
  if (!s) return 0;
  const dot = s.lastIndexOf(".");
  const comma = s.lastIndexOf(",");
  if (dot >= 0 && comma >= 0) s = dot > comma ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  else if (comma >= 0) s = /,\d{1,2}$/.test(s) && s.split(",").length === 2 ? s.replace(",", ".") : s.replace(/,/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const iso = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};

// ISO, day-first (the region's norm: 15/10/2026), "15 Oct 2026", Excel serials.
export function toDate(v: string | undefined): string | null {
  const s = toWestern(String(v ?? "")).trim();
  if (!s) return null;
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s);
  if (m) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    // Day-first unless that is impossible (10/15/2026 is clearly month-first).
    return +m[2] > 12 ? iso(y, +m[1], +m[2]) : iso(y, +m[2], +m[1]);
  }
  m = /^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s,-]+(\d{4})/i.exec(s);
  if (m && MONTHS.includes(m[2].toLowerCase())) return iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  m = /^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i.exec(s);
  if (m && MONTHS.includes(m[1].toLowerCase())) return iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  return null;
}

// A stable id for a campaign name; Arabic names have no Latin slug, so they're hashed
// (re-importing must land on the same id to replace rather than duplicate).
function campaignKey(name: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug.length >= 3 ? slug.slice(0, 80) : `c-${createHash("sha1").update(name.trim().toLowerCase()).digest("hex").slice(0, 10)}`;
}

const dayCount = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

// ---------- from rows to daily stats ----------

export type Period = { from: string; to: string };
type Totals = { spend: number; impressions: number; clicks: number; orders: number; revenue: number };

export type Built = {
  // Keyed `${client name}\u0000${currency}`.
  groups: Map<string, { client: string; currency: string; rows: DailyRow[] }>;
  errors: string[];
  skipped: number;
};

export function buildRows(table: Table, mapping: Mapping, opts: { period?: Period; currency: string; defaultCampaign: string }): Built {
  const cell = (r: string[], f: Field) => (mapping[f] === undefined ? "" : (r[mapping[f]!] ?? "").trim());
  const acc = new Map<string, { client: string; currency: string; campaign: string; date: string } & Totals>();
  const errors: string[] = [];
  let skipped = 0;

  const rows = table.rows.slice(0, MAX_ROWS);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const line = i + 2;
    if (!r.some((c) => c.trim())) continue;
    const totals: Totals = {
      spend: toNumber(cell(r, "spend")),
      impressions: Math.round(toNumber(cell(r, "impressions"))),
      clicks: Math.round(toNumber(cell(r, "clicks"))),
      orders: toNumber(cell(r, "orders")),
      revenue: toNumber(cell(r, "revenue")),
    };
    // Subtotal / "Total" lines would double-count everything.
    const label = `${cell(r, "campaign")} ${cell(r, "date")} ${cell(r, "client")}`.toLowerCase();
    if (/^\s*(grand\s+)?(sub)?total\b|\bإجمالي|\bالمجموع/.test(label)) {
      skipped++;
      continue;
    }
    if (!Object.values(totals).some((v) => v > 0)) {
      skipped++;
      continue;
    }

    let from = mapping.date === undefined ? opts.period?.from ?? null : toDate(cell(r, "date"));
    let to = mapping.endDate !== undefined ? toDate(cell(r, "endDate")) : mapping.date === undefined ? opts.period?.to ?? null : from;
    if (!from) {
      if (errors.length < 10) errors.push(mapping.date === undefined ? "Choose the period this report covers." : `Row ${line}: couldn't read the date “${cell(r, "date")}”.`);
      skipped++;
      continue;
    }
    to = to ?? from;
    if (to < from) [from, to] = [to, from];
    const days = dayCount(from, to);
    if (days > MAX_SPREAD_DAYS) {
      if (errors.length < 10) errors.push(`Row ${line}: the period is longer than a year.`);
      skipped++;
      continue;
    }

    const currencyCell = cell(r, "currency").toUpperCase();
    const currency = /^[A-Z]{3}$/.test(currencyCell) ? currencyCell : opts.currency;
    const client = cell(r, "client");
    const campaign = cell(r, "campaign") || opts.defaultCampaign;
    for (let d = 0; d < days; d++) {
      const date = addDays(from, d);
      const key = [client, currency, campaign, date].join("\u0000");
      const cur = acc.get(key) ?? { client, currency, campaign, date, spend: 0, impressions: 0, clicks: 0, orders: 0, revenue: 0 };
      // Whole counts are spread with the remainder on the last day so totals match the file.
      const share = (v: number, whole: boolean) => {
        if (!whole) return v / days;
        const base = Math.floor(v / days);
        return d === days - 1 ? v - base * (days - 1) : base;
      };
      cur.spend += share(totals.spend, false);
      cur.revenue += share(totals.revenue, false);
      cur.orders += share(totals.orders, false);
      cur.impressions += share(totals.impressions, true);
      cur.clicks += share(totals.clicks, true);
      acc.set(key, cur);
    }
  }

  const groups: Built["groups"] = new Map();
  for (const v of acc.values()) {
    const gk = `${v.client}\u0000${v.currency}`;
    const g = groups.get(gk) ?? { client: v.client, currency: v.currency, rows: [] };
    g.rows.push({
      campaignId: campaignKey(v.campaign),
      campaignName: v.campaign,
      date: v.date,
      spend: v.spend,
      impressions: v.impressions,
      clicks: v.clicks,
      conversions: v.orders,
      leads: 0,
      purchases: v.orders,
      messages: 0,
      revenue: v.revenue,
    });
    groups.set(gk, g);
  }
  return { groups, errors, skipped };
}

// ---------- preview & import ----------

export type Preview = {
  marketplace: Marketplace | null;
  headers: string[];
  mapping: Mapping;
  sample: string[][];
  rowCount: number;
  // Numbers that would be imported with the suggested columns, for a sanity check.
  totals: { spend: number; orders: number; revenue: number };
  dateRange: Period | null;
};

export async function previewFile(buf: Buffer, name: string): Promise<Preview> {
  const table = await parseTable(buf, name);
  const mapping = guessMapping(table.headers);
  const sums = { spend: 0, orders: 0, revenue: 0 };
  const dates: string[] = [];
  for (const r of table.rows.slice(0, MAX_ROWS)) {
    const label = `${r[mapping.campaign ?? -1] ?? ""} ${r[mapping.date ?? -1] ?? ""}`.toLowerCase();
    if (/^\s*(grand\s+)?(sub)?total\b|\bإجمالي|\bالمجموع/.test(label)) continue;
    if (mapping.spend !== undefined) sums.spend += toNumber(r[mapping.spend]);
    if (mapping.orders !== undefined) sums.orders += toNumber(r[mapping.orders]);
    if (mapping.revenue !== undefined) sums.revenue += toNumber(r[mapping.revenue]);
    const d = mapping.date !== undefined ? toDate(r[mapping.date]) : null;
    if (d) dates.push(d);
  }
  dates.sort();
  return {
    marketplace: guessMarketplace(name, table.headers),
    headers: table.headers,
    mapping,
    sample: table.rows.slice(0, 5),
    rowCount: table.rows.length,
    totals: sums,
    dateRange: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
  };
}

export type ImportInput = {
  orgId: number;
  marketplace: Marketplace;
  buf: Buffer;
  fileName: string;
  mapping: Mapping;
  // Used when the file has no client column.
  clientId?: number;
  currency: string;
  period?: Period;
};

export type ImportResult = { imported: number; accounts: number; clients: string[]; errors: string[]; skipped: number };

export async function importMarketplaceFile(input: ImportInput): Promise<ImportResult> {
  const db = getDb();
  const { orgId, marketplace } = input;
  const table = await parseTable(input.buf, input.fileName);
  const label = MARKET_LABEL[marketplace];
  const built = buildRows(table, input.mapping, { period: input.period, currency: input.currency, defaultCampaign: `${label} ads` });
  if (built.groups.size === 0) {
    return { imported: 0, accounts: 0, clients: [], errors: built.errors.length ? built.errors : ["No rows with spend, orders or sales were found."], skipped: built.skipped };
  }

  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  const convert = await loadConverter(org.currency);
  const existing = await db.select().from(clients).where(eq(clients.orgId, orgId));
  const fixed = input.clientId !== undefined ? existing.find((c) => c.id === input.clientId) : undefined;
  if (input.mapping.client === undefined && !fixed) return { imported: 0, accounts: 0, clients: [], errors: ["Choose which client this report belongs to."], skipped: built.skipped };

  let imported = 0;
  const touched = new Set<string>();
  const clientNames = new Set<string>();
  for (const g of built.groups.values()) {
    let client = fixed;
    if (!client) {
      const name = g.client || "Unassigned";
      client = existing.find((c) => c.name.trim().toLowerCase() === name.toLowerCase()) ?? matchClient(name, existing) ?? undefined;
      if (!client) {
        let slug = slugify(name);
        if (existing.some((c) => c.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
        [client] = await db.insert(clients).values({ orgId, name, slug }).returning();
        existing.push(client);
      }
    }
    const externalId = `${client.id}-${g.currency.toLowerCase()}`;
    const accountId = `${orgId}:${marketplace}:${externalId}`;
    await db
      .insert(adAccounts)
      .values({ id: accountId, orgId, platform: marketplace, externalId, name: label, currency: g.currency, clientId: client.id, lastSyncedAt: new Date() })
      .onConflictDoNothing();
    await db.update(adAccounts).set({ lastSyncedAt: new Date(), lastError: null }).where(and(eq(adAccounts.id, accountId), eq(adAccounts.orgId, orgId)));
    await saveRows(accountId, g.currency, g.rows, convert);
    imported += g.rows.length;
    touched.add(accountId);
    clientNames.add(client.name);
  }
  return { imported, accounts: touched.size, clients: [...clientNames], errors: built.errors, skipped: built.skipped };
}
