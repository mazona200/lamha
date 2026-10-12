// Fills the dashboard with realistic sample numbers for previews and sales demos.
//   npm run demo:load    — create clients (if missing) + demo ad accounts with 90 days of data
//   npm run demo:clear   — delete every demo ad account and its numbers (clients are kept)
// Demo accounts are marked "(demo)" and have external IDs starting with "demo-".
import { eq, like } from "drizzle-orm";
import { addDays, todayISO } from "../src/lib/config";
import { adAccounts, clients, dailyStats, getDb, type Platform } from "../src/lib/db";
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
  { name: "Herbs India", currency: "EGP", goal: "purchases", aov: 1100, accounts: [["meta", 12000], ["google", 4000], ["tiktok", 3000]] },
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
};
const GOAL_RATE: Record<Goal, number> = { purchases: 0.012, leads: 0.07, messages: 0.11 };
// Gulf ad auctions cost far more than Egypt's.
const MARKET_CPM: Record<string, number> = { EGP: 1, SAR: 2.5 };

// Seeded random so a reload gives the same picture.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jitter = (spread: number) => 1 + (rand() * 2 - 1) * spread;

async function clear() {
  const db = getDb();
  const removed = await db.delete(adAccounts).where(like(adAccounts.externalId, "demo-%")).returning();
  console.log(`Removed ${removed.length} demo ad accounts and their numbers.`);
}

async function load() {
  await clear();
  const db = getDb();
  await refreshFxRates();
  const convert = await loadConverter();
  const today = todayISO();

  for (const spec of CLIENTS) {
    const slug = slugify(spec.name);
    let [client] = await db.select().from(clients).where(eq(clients.slug, slug));
    if (!client) [client] = await db.insert(clients).values({ name: spec.name, slug }).returning();

    // SAR accounts: benchmarks are in EGP, so scale CPM into the account currency.
    const egpPerUnit = convert(1, spec.currency, today);

    for (const [platform, budget] of spec.accounts) {
      const ext = `demo-${slug}-${platform}`;
      const id = `${platform}:${ext}`;
      await db.insert(adAccounts).values({
        id, platform, externalId: ext, name: `${spec.name} – ${platform} (demo)`,
        currency: spec.currency, timezone: spec.currency === "SAR" ? "Asia/Riyadh" : "Africa/Cairo",
        clientId: client.id, lastSyncedAt: new Date(),
      });

      const b = BENCH[platform];
      const rows = [];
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
}

(process.argv.includes("--clear") ? clear() : load()).then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
