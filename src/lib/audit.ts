import "server-only";
import { and, between, eq, isNotNull } from "drizzle-orm";
import { addDays, todayISO } from "./config";
import { adAccounts, clients, dailyStats, getDb, type AuditInputs } from "./db";
import { money } from "./format";
import type { T } from "./i18n";

// The agency's own clients over the last 90 days, as medians, so a prospect
// is compared with real results rather than made-up industry numbers. Only
// used when there are at least three comparable clients.
export type Portfolio = { cpr: Record<AuditInputs["resultType"], number | null>; roas: number | null; clients: number };

const median = (xs: number[]) => {
  if (xs.length < 3) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

export async function portfolio(orgId: number, timeZone: string): Promise<Portfolio> {
  const to = todayISO(timeZone);
  const rows = await getDb()
    .select({ clientId: adAccounts.clientId, spend: dailyStats.spendBase, revenue: dailyStats.revenueBase, leads: dailyStats.leads, purchases: dailyStats.purchases, messages: dailyStats.messages })
    .from(dailyStats)
    .innerJoin(adAccounts, eq(adAccounts.id, dailyStats.accountId))
    .innerJoin(clients, eq(clients.id, adAccounts.clientId))
    .where(and(eq(adAccounts.orgId, orgId), isNotNull(adAccounts.clientId), between(dailyStats.date, addDays(to, -90), to)));
  const by = new Map<number, { spend: number; revenue: number; leads: number; purchases: number; messages: number }>();
  for (const r of rows) {
    const c = by.get(r.clientId!) ?? { spend: 0, revenue: 0, leads: 0, purchases: 0, messages: 0 };
    c.spend += r.spend;
    c.revenue += r.revenue;
    c.leads += r.leads;
    c.purchases += r.purchases;
    c.messages += r.messages;
    by.set(r.clientId!, c);
  }
  const list = [...by.values()].filter((c) => c.spend > 0);
  // A client counts toward a result type only with enough of them to be meaningful.
  const cprOf = (k: "leads" | "purchases" | "messages") => median(list.filter((c) => c[k] >= 20).map((c) => c.spend / c[k]));
  return {
    cpr: { purchases: cprOf("purchases"), leads: cprOf("leads"), messages: cprOf("messages") },
    roas: median(list.filter((c) => c.revenue > 0).map((c) => c.revenue / c.spend)),
    clients: list.length,
  };
}

export type Finding = { tone: "bad" | "warn" | "good"; title: string; body: string; value?: number };

const RESULT_WORD = { purchases: "purchase", leads: "lead", messages: "conversation" } as const;

export function findings(i: AuditInputs, p: Portfolio, currency: string, t: T): Finding[] {
  const out: Finding[] = [];
  const cpr = i.results > 0 ? i.spend / i.results : NaN;
  const bench = p.cpr[i.resultType];
  const word = t(RESULT_WORD[i.resultType]);

  if (Number.isFinite(cpr) && bench) {
    if (cpr > bench * 1.15) {
      const save = i.spend * (1 - bench / cpr);
      out.push({ tone: "bad", value: save, title: t("You pay {pct}% more per {word} than the brands we manage", { pct: Math.round((cpr / bench - 1) * 100), word }), body: t("{cpr} per {word} against a median of {bench}. At our clients' efficiency, the same results would cost about {save} less each month.", { cpr: money(cpr, currency), bench: money(bench, currency), word, save: money(save, currency, { compact: true }) }) });
    } else {
      out.push({ tone: "good", title: t("Your cost per {word} is in a healthy range", { word }), body: t("{cpr} against a median of {bench} across the brands we manage. The next gains come from scale and creative, not cutting waste.", { cpr: money(cpr, currency), bench: money(bench, currency) }) });
    }
  }

  if (i.revenue != null && i.revenue > 0 && i.spend > 0) {
    const roas = i.revenue / i.spend;
    if (i.returnRate != null && i.returnRate >= 0.1) {
      const kept = i.revenue * (1 - i.returnRate);
      out.push({ tone: i.returnRate >= 0.2 ? "bad" : "warn", value: i.revenue - kept, title: t("Cancellations and returns hide {pct}% of your sales", { pct: Math.round(i.returnRate * 100) }), body: t("Your ads report a ROAS of {roas}, but after cancellations and returns the real figure is about {real}. That's roughly {lost} a month the ad platforms still count as sales.", { roas: `${roas.toFixed(2)}×`, real: `${(kept / i.spend).toFixed(2)}×`, lost: money(i.revenue - kept, currency, { compact: true }) }) });
    }
    if (p.roas && roas < p.roas * 0.8) {
      out.push({ tone: "warn", title: t("Return on ad spend is below what we usually see"), body: t("{roas} against a median of {bench} across the brands we manage.", { roas: `${roas.toFixed(2)}×`, bench: `${p.roas.toFixed(2)}×` }) });
    }
  } else if (i.resultType === "purchases") {
    out.push({ tone: "warn", title: t("Sales value isn't being tracked"), body: t("Without the value of each sale you can't see return on ad spend, so budget decisions are guesses. Fixing tracking is usually the first week's work.") });
  }

  if (i.results > 0 && i.results < 50 && i.resultType !== "leads") {
    out.push({ tone: "warn", title: t("Too few results for the algorithms to learn"), body: t("{n} {word}s a month is below what Meta and TikTok need to optimise well (around 50 a week per ad set). Fewer, bigger campaigns usually lower the cost.", { n: i.results, word }) });
  }

  if (i.platforms.length === 1) {
    out.push({ tone: "warn", title: t("All your budget is on one platform"), body: t("In the Gulf and Egypt, TikTok and Snapchat often bring cheaper reach for the same audience. A small test budget shows quickly whether they work for you.") });
  }
  return out;
}
