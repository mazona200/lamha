// Fills a workspace with realistic sample numbers for previews and sales demos.
//   npm run demo:load -- owner@agency.com    — clients (if missing) + demo accounts with 90 days of data
//   npm run demo:clear -- owner@agency.com   — delete that workspace's demo accounts (clients are kept)
// Demo accounts are marked "(demo)" and have external IDs starting with "demo-".
import { eq, like } from "drizzle-orm";
import { addDays, todayISO } from "../src/lib/config";
import { and } from "drizzle-orm";
import { adAccounts, clients, dailyStats, getDb, notes, orgs, users, type Platform } from "../src/lib/db";
import { loadConverter, refreshFxRates } from "../src/lib/fx";
import { slugify } from "../src/lib/matching";

type Goal = "purchases" | "leads" | "messages";
type Spec = { name: string; currency: string; goal: Goal; aov: number; accounts: [Platform, number][] };

// Daily budget per account in the account's currency.
const CLIENTS: Spec[] = [
  { name: "Isis", currency: "EGP", goal: "purchases", aov: 650, accounts: [["meta", 9000], ["tiktok", 3500]] },
  { name: "Stitch and Seed", currency: "EGP", goal: "purchases", aov: 1400, accounts: [["meta", 4500], ["tiktok", 1500]] },
  { name: "Chefy Mix", currency: "EGP", goal: "messages", aov: 900, accounts: [["meta", 3000], ["tiktok", 1200]] },
  { name: "G Power", currency: "EGP", goal: "leads", aov: 0, accounts: [["meta", 5000], ["google", 2500]] },
  { name: "Spritz", currency: "EGP", goal: "purchases", aov: 800, accounts: [["meta", 6000], ["tiktok", 2500], ["snapchat", 1000]] },
  { name: "Herbs India", currency: "EGP", goal: "purchases", aov: 1100, accounts: [["meta", 12000], ["google", 4000], ["tiktok", 3000], ["amazon", 2500]] },
  { name: "Fiancee", currency: "EGP", goal: "messages", aov: 0, accounts: [["meta", 3500], ["tiktok", 1000]] },
  { name: "BEC", currency: "EGP", goal: "leads", aov: 0, accounts: [["meta", 7000], ["google", 5000]] },
  { name: "Zeina", currency: "EGP", goal: "messages", aov: 0, accounts: [["meta", 2500]] },
  { name: "Herbs India Saudi", currency: "SAR", goal: "purchases", aov: 180, accounts: [["meta", 400], ["snapchat", 300], ["tiktok", 150]] },
  { name: "Dblshot", currency: "EGP", goal: "leads", aov: 0, accounts: [["meta", 1500], ["google", 800]] },
];

// Rough market benchmarks per platform: CPM (EGP), CTR, click→result rate multiplier.
const BENCH: Record<Platform, { cpm: number; ctr: number; cvr: number; camps: string[] }> = {
  meta: { cpm: 55, ctr: 0.013, cvr: 1, camps: ["Prospecting – Broad", "Retargeting – 30 days", "Advantage+ Shopping"] },
  google: { cpm: 160, ctr: 0.055, cvr: 1.3, camps: ["Search – Brand", "Search – Generic", "Performance Max"] },
  tiktok: { cpm: 28, ctr: 0.009, cvr: 0.6, camps: ["Spark Ads – UGC", "In-Feed – Conversions"] },
  snapchat: { cpm: 22, ctr: 0.007, cvr: 0.5, camps: ["Story Ads", "Collection Ads"] },
  amazon: { cpm: 90, ctr: 0.004, cvr: 2.5, camps: ["Sponsored Products – Auto", "Sponsored Brands – Store"] },
};
const GOAL_RATE: Record<Goal, number> = { purchases: 0.012, leads: 0.07, messages: 0.11 };
// Gulf ad auctions cost far more than Egypt's.
const MARKET_CPM: Record<string, number> = { EGP: 1, SAR: 2.5 };

// Seeded random so a reload gives the same picture.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jitter = (spread: number) => 1 + (rand() * 2 - 1) * spread;

async function orgFor(email: string | undefined) {
  if (!email) throw new Error("Pass the workspace owner's email: npm run demo:load -- you@agency.com");
  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
  if (!u) throw new Error(`No login with email ${email}`);
  const [org] = await db.select().from(orgs).where(eq(orgs.id, u.orgId));
  return org;
}

async function clear(orgId: number) {
  const db = getDb();
  const removed = await db.delete(adAccounts).where(and(eq(adAccounts.orgId, orgId), like(adAccounts.externalId, "demo-%"))).returning();
  console.log(`Removed ${removed.length} demo ad accounts and their numbers.`);
}

async function load(org: typeof orgs.$inferSelect) {
  await clear(org.id);
  const db = getDb();
  await refreshFxRates();
  const convert = await loadConverter(org.currency);
  const toEgp = await loadConverter("EGP");
  const toEgpToOrg = (await loadConverter(org.currency))(1, "EGP", todayISO(org.timezone));
  const today = todayISO(org.timezone);

  for (const spec of CLIENTS) {
    const slug = slugify(spec.name);
    let [client] = await db.select().from(clients).where(and(eq(clients.orgId, org.id), eq(clients.slug, slug)));
    if (!client) [client] = await db.insert(clients).values({ orgId: org.id, name: spec.name, slug, resultType: spec.goal }).returning();
    // Budgets/fees for pacing and profit demos (a few deliberately off-pace).
    const monthly = spec.accounts.reduce((a, [, b]) => a + b, 0) * 30 * toEgp(1, spec.currency, today) * toEgpToOrg;
    const skew = spec.name === "Herbs India" ? 0.8 : spec.name === "Zeina" ? 1.4 : spec.name === "BEC" ? 0.85 : 1.08;
    await db.update(clients).set({
      monthlyBudget: Math.round(monthly * skew / 1000) * 1000,
      monthlyFee: Math.round((15000 + monthly * 0.04) / 1000) * 1000,
      feePercent: spec.name === "Herbs India" || spec.name === "Isis" ? 8 : null,
    }).where(eq(clients.id, client.id));

    // SAR accounts: benchmarks are in EGP, so scale CPM into the account currency.
    const egpPerUnit = toEgp(1, spec.currency, today);

    for (const [platform, budget] of spec.accounts) {
      const ext = `demo-${slug}-${platform}`;
      const id = `${org.id}:${platform}:${ext}`;
      await db.insert(adAccounts).values({
        id, orgId: org.id, platform, externalId: ext, name: `${spec.name} – ${platform} (demo)`,
        currency: spec.currency, timezone: spec.currency === "SAR" ? "Asia/Riyadh" : "Africa/Cairo",
        clientId: client.id, lastSyncedAt: new Date(),
      });

      const b = BENCH[platform];
      const rows: (typeof dailyStats.$inferInsert)[] = [];
      for (let d = 0; d < 90; d++) {
        const date = addDays(today, -d);
        const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
        // Gentle growth over the quarter + busier Thursday–Saturday.
        const trend = 1 + (90 - d) * 0.003;
        const weekly = dow === 4 || dow === 5 || dow === 6 ? 1.15 : 0.95;
        b.camps.forEach((campaignName, i) => {
          const share = i === 0 ? 0.55 : i === 1 ? 0.3 : 0.15;
          const spend = budget * share * trend * weekly * jitter(0.25);
          const impressions = Math.round((spend * egpPerUnit / (b.cpm * (MARKET_CPM[spec.currency] ?? 1) * jitter(0.2))) * 1000);
          const clicks = Math.round(impressions * b.ctr * jitter(0.25));
          const results = Math.round(clicks * GOAL_RATE[spec.goal] * b.cvr * jitter(0.35) * (i === 1 ? 1.6 : 1));
          const purchases = spec.goal === "purchases" ? results : 0;
          const revenue = purchases * spec.aov * jitter(0.2);
          rows.push({
            accountId: id, campaignId: `c${i}`, campaignName, date,
            spend, spendBase: convert(spend, spec.currency, date),
            impressions, clicks, conversions: results,
            leads: spec.goal === "leads" ? results : 0,
            purchases,
            messages: spec.goal === "messages" ? results : 0,
            revenue, revenueBase: convert(revenue, spec.currency, date),
          });
        });
      }
      for (let i = 0; i < rows.length; i += 400) await db.insert(dailyStats).values(rows.slice(i, i + 400));
    }
    console.log(`✓ ${spec.name}`);
  }
  // A few notes on the chart.
  const all = await db.select().from(clients).where(eq(clients.orgId, org.id));
  const id = (n: string) => all.find((c) => c.name === n)?.id ?? null;
  await db.delete(notes).where(eq(notes.orgId, org.id));
  await db.insert(notes).values([
    { orgId: org.id, clientId: id("Herbs India"), date: addDays(today, -12), text: "Launched new UGC creatives", visibleToClient: true },
    { orgId: org.id, clientId: id("BEC"), date: addDays(today, -20), text: "Lead form shortened to 3 fields", visibleToClient: true },
    { orgId: org.id, clientId: null, date: addDays(today, -6), text: "Meta outage in the afternoon", visibleToClient: false },
  ]);
}

const email = process.argv.slice(2).find((a) => a.includes("@"));
orgFor(email).then((org) => (process.argv.includes("--clear") ? clear(org.id) : load(org))).then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
