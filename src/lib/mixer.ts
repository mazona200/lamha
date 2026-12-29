import "server-only";
import { eq } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { adAccounts, clients, dailyStats, getDb } from "./db";
import type { T } from "./i18n";
import { pacing } from "./pacing";
import { fitPlanner } from "./planner";
import { metricCols, statsWhere } from "./queries";
import { SOURCE_LABEL, SOURCE_ORDER } from "./sources";

// One channel per client on the mixing desk.
export type Channel = {
  id: number;
  name: string;
  sources: string[];
  budget: number; // the monthly budget saved in the app, or last 30 days' spend when none is set
  hasBudget: boolean;
  spent: number; // this month so far
  forecast: number;
  // results = results30 × (budget / spend30)^b
  model: { spend30: number; results30: number; b: number; sure: boolean } | null;
  why?: string; // why there is no estimate
};

export async function mixerData(orgId: number, timeZone: string, t: T): Promise<Channel[]> {
  const to = addDays(todayISO(timeZone), -1);
  const [list, rows, pace] = await Promise.all([
    getDb().select().from(clients).where(eq(clients.orgId, orgId)),
    getDb()
      .select({ date: dailyStats.date, clientId: adAccounts.clientId, source: adAccounts.platform, spend: metricCols.spend, conversions: metricCols.conversions })
      .from(dailyStats)
      .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
      .leftJoin(clients, eq(clients.id, adAccounts.clientId))
      .where(statsWhere(addDays(to, -59), to, { orgId }))
      .groupBy(dailyStats.date, adAccounts.clientId, adAccounts.platform),
    pacing(orgId, timeZone),
  ]);
  const since = addDays(to, -29);
  return list
    .map((c) => {
      const mine = rows.filter((r) => r.clientId === c.id);
      const days = new Map<string, { spend: number; conversions: number }>();
      const last = { spend: 0, conversions: 0 };
      for (const r of mine) {
        const d = days.get(r.date) ?? { spend: 0, conversions: 0 };
        d.spend += r.spend;
        d.conversions += r.conversions;
        days.set(r.date, d);
        if (r.date >= since) {
          last.spend += r.spend;
          last.conversions += r.conversions;
        }
      }
      const m = fitPlanner([...days.values()], last, t);
      const p = pace.find((x) => x.clientId === c.id);
      const saved = c.monthlyBudget ?? 0;
      return {
        id: c.id,
        name: c.name,
        sources: SOURCE_ORDER.filter((s) => mine.some((r) => r.source === s)).map((s) => SOURCE_LABEL[s]),
        budget: saved > 0 ? saved : Math.round(last.spend),
        hasBudget: saved > 0,
        spent: p?.spent ?? 0,
        forecast: p?.forecast ?? 0,
        model: m.ok ? { spend30: m.spend30, results30: m.results30, b: m.b, sure: m.r2 >= 0.25 } : null,
        why: m.reason,
      };
    })
    .filter((c) => c.budget > 0)
    .sort((a, b) => b.budget - a.budget);
}
