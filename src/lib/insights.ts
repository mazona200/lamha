import { change, money, safeDiv } from "./format";
import type { ClientRow, Metrics } from "./queries";
import type { Source } from "./db/schema";
import { SOURCE_LABEL } from "./sources";
import { makeT, type T } from "./i18n";

export type Insight = { tone: "good" | "bad" | "info"; label: string; title: string; body: string };

type Camp = Metrics & { accountId: string; campaignId: string; campaignName: string; source: Source };
type Src = Metrics & { source: Source };

const pctTxt = (d: number) => `${Math.abs(Math.round(d * 100))}%`;

// Plain-language highlights for the top of a dashboard. Comparisons are always
// against the previous period of the same length, and only fire when the
// numbers are big enough to mean something.
export function buildInsights(args: {
  cur: Metrics;
  prev: Metrics;
  sources: Src[];
  prevSources: Src[];
  camps: Camp[];
  prevCamps: Camp[];
  clients?: ClientRow[];
  currency: string;
}, t: T = makeT("en")): Insight[] {
  const { cur, prev, sources, prevSources, camps, prevCamps, clients, currency } = args;
  const out: Insight[] = [];

  // 1. Where spend moved.
  const dSpend = change(cur.spend, prev.spend);
  if (dSpend != null && Math.abs(dSpend) >= 0.05) {
    const prevBy = new Map(prevSources.map((s) => [s.source, s.spend]));
    const moves = sources.map((s) => ({ s: s.source, d: s.spend - (prevBy.get(s.source) ?? 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    const top = moves[0];
    out.push({
      tone: "info",
      label: t("Spend"),
      title: t(dSpend > 0 ? "Spend up {pct} to {amount}" : "Spend down {pct} to {amount}", { pct: pctTxt(dSpend), amount: money(cur.spend, currency, { compact: true }) }),
      body: top ? t("Biggest change: {source} ({change}).", { source: t(SOURCE_LABEL[top.s]), change: `${top.d > 0 ? "+" : "−"}${money(Math.abs(top.d), currency, { compact: true })}` }) : "",
    });
  }

  // 2. Overall efficiency.
  const cpr = safeDiv(cur.spend, cur.conversions);
  const dCpr = change(cpr, safeDiv(prev.spend, prev.conversions));
  if (dCpr != null && Math.abs(dCpr) >= 0.05 && prev.conversions >= 20) {
    out.push({
      tone: dCpr < 0 ? "good" : "bad",
      label: t(dCpr < 0 ? "Improving" : "Watch"),
      title: t(dCpr < 0 ? "Cost per result down {pct} to {amount}" : "Cost per result up {pct} to {amount}", { pct: pctTxt(dCpr), amount: money(cpr, currency) }),
      body: t("{cur} results this period vs {prev} before.", { cur: Math.round(cur.conversions).toLocaleString(), prev: Math.round(prev.conversions).toLocaleString() }),
    });
  }

  // 3. Campaigns getting more expensive (meaningful spend only).
  const prevBy = new Map(prevCamps.map((c) => [`${c.accountId}:${c.campaignId}`, c]));
  const scored = camps
    .filter((c) => c.spend >= cur.spend * 0.02 && c.conversions >= 5)
    .map((c) => {
      const p = prevBy.get(`${c.accountId}:${c.campaignId}`);
      if (!p || p.conversions < 10) return null;
      return { c, d: change(safeDiv(c.spend, c.conversions), safeDiv(p.spend, p.conversions)) };
    })
    .filter((x): x is { c: Camp; d: number } => x != null && x.d != null);
  const worst = scored.filter((x) => x.d >= 0.25).sort((a, b) => b.d - a.d)[0];
  if (worst) {
    out.push({
      tone: "bad",
      label: t("Watch"),
      title: t("“{campaign}” cost per result up {pct}", { campaign: worst.c.campaignName, pct: pctTxt(worst.d) }),
      body: t("{source} · now {cpr} per result on {spend} spend.", { source: t(SOURCE_LABEL[worst.c.source]), cpr: money(safeDiv(worst.c.spend, worst.c.conversions), currency), spend: money(worst.c.spend, currency, { compact: true }) }),
    });
  }

  // 4. Best improvement — a client (agency view) or a campaign (client view).
  if (clients?.length) {
    const best = clients
      .filter((c) => c.clientId != null && c.prevConversions >= 20 && c.conversions >= 20)
      .map((c) => ({ c, d: change(safeDiv(c.spend, c.conversions), safeDiv(c.prevSpend, c.prevConversions)) }))
      .filter((x): x is { c: ClientRow; d: number } => x.d != null && x.d <= -0.05)
      .sort((a, b) => a.d - b.d)[0];
    if (best) {
      out.push({
        tone: "good",
        label: t("Improving"),
        title: t("{client}: cost per result down {pct}", { client: best.c.name, pct: pctTxt(best.d) }),
        body: t("Now {cpr} per result across {sources}.", { cpr: money(safeDiv(best.c.spend, best.c.conversions), currency), sources: best.c.sources.map((s) => t(SOURCE_LABEL[s])).join(t(", ")) }),
      });
    }
  } else {
    const best = scored.filter((x) => x.d <= -0.1).sort((a, b) => a.d - b.d)[0];
    if (best) {
      out.push({
        tone: "good",
        label: t("Improving"),
        title: t("“{campaign}” cost per result down {pct}", { campaign: best.c.campaignName, pct: pctTxt(best.d) }),
        body: t("{source} · now {cpr} per result.", { source: t(SOURCE_LABEL[best.c.source]), cpr: money(safeDiv(best.c.spend, best.c.conversions), currency) }),
      });
    }
  }

  // 5. Return on spend, when revenue is tracked.
  const dRoas = change(safeDiv(cur.revenue, cur.spend), safeDiv(prev.revenue, prev.spend));
  if (out.length < 4 && cur.revenue > 0 && dRoas != null && Math.abs(dRoas) >= 0.05) {
    out.push({
      tone: dRoas > 0 ? "good" : "bad",
      label: t(dRoas > 0 ? "Improving" : "Watch"),
      title: t(dRoas > 0 ? "ROAS up {pct} to {value}" : "ROAS down {pct} to {value}", { pct: pctTxt(dRoas), value: `${safeDiv(cur.revenue, cur.spend).toFixed(2)}×` }),
      body: t("{amount} tracked revenue this period.", { amount: money(cur.revenue, currency, { compact: true }) }),
    });
  }

  return out.slice(0, 4);
}
