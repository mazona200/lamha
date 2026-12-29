import "server-only";
import { needsAttention, lastWeek } from "./attention";
import { addDays, todayISO } from "./config";
import { count, money, safeDiv } from "./format";
import type { T } from "./i18n";
import { pacing } from "./pacing";
import { allDays, byClient, daily, totals } from "./queries";

// The day told as a few full-screen cards: what happened, what needs a
// decision, what went well. Everything comes from the same rules as
// "Needs attention" and the reports.
export type BriefCard = {
  key: string;
  tone: "sun" | "coral" | "sky" | "leaf" | "lilac";
  title: string;
  body: string;
  bars?: number[]; // last seven days, the last one highlighted
  ring?: number; // 0–100, share of a budget
  cta?: { label: string; href: string };
  alert?: { key: string; title: string; client: string }; // can be marked as done
};
export type Brief = { day: string; cards: BriefCard[] };

const MAX_ALERTS = 4;

export async function briefing(o: { orgId: number; timeZone: string; currency: string; clientId?: number; isClient: boolean }, t: T): Promise<Brief> {
  const { orgId, timeZone, currency, isClient } = o;
  const clientIds = o.clientId == null ? undefined : [o.clientId];
  const f = { orgId, clientIds };
  const today = todayISO(timeZone);
  const yest = addDays(today, -1);
  const [pace, y, before, week, rows] = await Promise.all([
    pacing(orgId, timeZone, clientIds),
    totals(yest, yest, f),
    totals(addDays(yest, -7), addDays(yest, -1), f),
    daily(addDays(yest, -6), yest, f),
    clientIds ? Promise.resolve([]) : byClient(lastWeek(timeZone), f),
  ]);
  const alerts = await needsAttention({ orgId, timeZone, currency, clientIds, pace, isClient }, t);
  const cards: BriefCard[] = [];

  const spendBy = new Map(week.map((d) => [d.date, d.conversions || d.spend]));
  const bars = allDays(addDays(yest, -6), yest).map((d) => spendBy.get(d) ?? 0);
  if (y.spend > 0) {
    const usual = before.conversions / 7;
    const diff = usual > 0 ? y.conversions / usual - 1 : null;
    const pct = diff == null ? "" : `${Math.round(Math.abs(diff) * 100)}%`;
    cards.push({
      key: "yesterday",
      tone: "sun",
      title: y.conversions > 0 ? t("Yesterday brought {n} results.", { n: count(y.conversions) }) : t("Yesterday spent {amount} with no results yet.", { amount: money(y.spend, currency, { compact: true }) }),
      body: [
        y.conversions > 0 ? t("{spend} spent, {cpr} for each result.", { spend: money(y.spend, currency), cpr: money(safeDiv(y.spend, y.conversions), currency) }) : "",
        diff == null ? "" : Math.abs(diff) < 0.05 ? t("That is about your usual day.") : diff > 0 ? t("That is {pct} above your usual day.", { pct }) : t("That is {pct} below your usual day.", { pct }),
      ].filter(Boolean).join(" "),
      bars,
    });
  } else {
    cards.push({ key: "yesterday", tone: "sun", title: t("Nothing was spent yesterday."), body: before.spend > 0 ? t("The week before averaged {amount} a day.", { amount: money(before.spend / 7, currency) }) : t("There is no spend in the last week either."), bars: bars.some(Boolean) ? bars : undefined });
  }

  for (const a of alerts.slice(0, MAX_ALERTS)) {
    const p = a.key.startsWith("pace:") ? pace.find((x) => `pace:${x.clientId}` === a.key) : undefined;
    cards.push({
      key: a.key,
      tone: a.tone === "bad" ? "coral" : "sky",
      title: a.client && !isClient ? `${a.client}: ${a.title}` : a.title,
      body: a.detail ?? "",
      ring: p ? Math.min(100, Math.round((p.spent / p.budget) * 100)) : undefined,
      // Clients read the briefing; the links go to agency pages.
      cta: isClient ? undefined : { label: a.cta, href: a.href },
      alert: isClient ? undefined : { key: a.key, title: a.title, client: a.client ?? "" },
    });
  }

  // The client whose results grew most this week on at least ten results.
  const up = rows
    .filter((r) => r.clientId != null && r.conversions >= 10 && r.prevConversions > 0 && r.conversions > r.prevConversions * 1.1)
    .sort((a, b) => b.conversions / b.prevConversions - a.conversions / a.prevConversions)[0];
  if (up) {
    cards.push({
      key: "best",
      tone: "leaf",
      title: t("{name} had the best week.", { name: up.name }),
      body: t("{now} results against {before} the week before, at {cpr} each.", { now: count(up.conversions), before: count(up.prevConversions), cpr: money(safeDiv(up.spend, up.conversions), currency) }),
      bars: up.trend,
      cta: up.slug ? { label: t("Open {name}", { name: up.name }), href: `/app/clients/${up.slug}` } : undefined,
    });
  }

  const left = alerts.length - Math.min(alerts.length, MAX_ALERTS);
  cards.push({
    key: "end",
    tone: "lilac",
    title: alerts.length ? t("That is everything for now.") : t("Nothing needs you today."),
    body: left > 0 ? t("{n} smaller things are waiting in Needs attention.", { n: left }) : t("Watch the money move, or go straight to the full numbers."),
    cta: left > 0 && !isClient ? { label: t("See the rest"), href: "/app/overview" } : undefined,
  });
  return { day: today, cards };
}
