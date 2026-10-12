import { change, money, safeDiv } from "./format";
import type { ClientRow, Metrics } from "./queries";
import type { Source } from "./db/schema";
import { SOURCE_LABEL } from "./sources";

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
}): Insight[] {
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
      label: "Spend",
      title: `Spend ${dSpend > 0 ? "up" : "down"} ${pctTxt(dSpend)} to ${money(cur.spend, currency, { compact: true })}`,
      body: top ? `Biggest change: ${SOURCE_LABEL[top.s]} (${top.d > 0 ? "+" : "−"}${money(Math.abs(top.d), currency, { compact: true })}).` : "",
    });
  }

  // 2. Overall efficiency.
  const cpr = safeDiv(cur.spend, cur.conversions);
  const dCpr = change(cpr, safeDiv(prev.spend, prev.conversions));
  if (dCpr != null && Math.abs(dCpr) >= 0.05 && prev.conversions >= 20) {
    out.push({
      tone: dCpr < 0 ? "good" : "bad",
      label: dCpr < 0 ? "Improving" : "Watch",
      title: `Cost per result ${dCpr < 0 ? "down" : "up"} ${pctTxt(dCpr)} to ${money(cpr, currency)}`,
      body: `${Math.round(cur.conversions).toLocaleString()} results this period vs ${Math.round(prev.conversions).toLocaleString()} before.`,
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
      label: "Watch",
      title: `“${worst.c.campaignName}” cost per result up ${pctTxt(worst.d)}`,
      body: `${SOURCE_LABEL[worst.c.source]} · now ${money(safeDiv(worst.c.spend, worst.c.conversions), currency)} per result on ${money(worst.c.spend, currency, { compact: true })} spend.`,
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
        label: "Improving",
        title: `${best.c.name}: cost per result down ${pctTxt(best.d)}`,
        body: `Now ${money(safeDiv(best.c.spend, best.c.conversions), currency)} per result across ${best.c.sources.map((s) => SOURCE_LABEL[s]).join(", ")}.`,
      });
    }
  } else {
    const best = scored.filter((x) => x.d <= -0.1).sort((a, b) => a.d - b.d)[0];
    if (best) {
      out.push({
        tone: "good",
        label: "Improving",
        title: `“${best.c.campaignName}” cost per result down ${pctTxt(best.d)}`,
        body: `${SOURCE_LABEL[best.c.source]} · now ${money(safeDiv(best.c.spend, best.c.conversions), currency)} per result.`,
      });
    }
  }

  // 5. Return on spend, when revenue is tracked.
  const dRoas = change(safeDiv(cur.revenue, cur.spend), safeDiv(prev.revenue, prev.spend));
  if (out.length < 4 && cur.revenue > 0 && dRoas != null && Math.abs(dRoas) >= 0.05) {
    out.push({
      tone: dRoas > 0 ? "good" : "bad",
      label: dRoas > 0 ? "Improving" : "Watch",
      title: `ROAS ${dRoas > 0 ? "up" : "down"} ${pctTxt(dRoas)} to ${safeDiv(cur.revenue, cur.spend).toFixed(2)}×`,
      body: `${money(cur.revenue, currency, { compact: true })} tracked revenue this period.`,
    });
  }

  return out.slice(0, 4);
}
