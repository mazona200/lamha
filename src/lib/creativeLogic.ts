import { addDays } from "./config";

// Pure rules for creative intelligence: fatigue, name tags, what wins. No
// database in here, so the numbers behind every flag can be read in one place.

// ---------- fatigue ----------

// The rule, stated once and shown on the page as plain language.
export const FATIGUE_RULE = {
  window: 7, // days: the ad's first week against the last seven complete days
  minImpressions: 3000, // in each of the two weeks, or there is too little to compare
  ctrDrop: 0.25, // link CTR down at least this much from the first week → "watch"
  strongCtrDrop: 0.4, // …or this much → "fatigued" on its own
  cprRise: 0.4, // cost per result up at least this much (with minResults in both weeks) → "fatigued"
  minResults: 5,
  spendHolds: 0.6, // last week's spend at least this share of the first week's, so the ad is still being pushed
} as const;

export type Window = { impressions: number; clicks: number; spend: number; results: number };
export type FatigueStatus = "fatigued" | "watch" | "ok" | "early";

export type Fatigue = {
  status: FatigueStatus;
  ctrFirst: number | null;
  ctrNow: number | null;
  ctrChange: number | null;
  cprFirst: number | null;
  cprNow: number | null;
  cprChange: number | null;
  spendRatio: number | null;
  // The ad was already running when our history starts, so "first week" means
  // the first week on record rather than its true launch week.
  approxStart: boolean;
};

const ctrOf = (w: Window) => (w.impressions > 0 ? w.clicks / w.impressions : null);
const cprOf = (w: Window) => (w.results >= FATIGUE_RULE.minResults ? w.spend / w.results : null);

// `first` is the ad's first seven days of delivery on record, `recent` the last
// seven complete days (today is still filling in).
export function evaluateFatigue(input: { first: Window; recent: Window; firstDate: string; approxStart: boolean; today: string }): Fatigue {
  const { first, recent, firstDate, approxStart, today } = input;
  const R = FATIGUE_RULE;
  const out: Fatigue = { status: "early", ctrFirst: ctrOf(first), ctrNow: ctrOf(recent), ctrChange: null, cprFirst: cprOf(first), cprNow: cprOf(recent), cprChange: null, spendRatio: first.spend > 0 ? recent.spend / first.spend : null, approxStart };

  // The two weeks must not overlap: the ad needs at least 14 days of life.
  if (firstDate > addDays(today, -2 * R.window)) return out;
  if (first.impressions < R.minImpressions || recent.impressions < R.minImpressions) return out;
  if (!out.ctrFirst || out.ctrNow == null || out.spendRatio == null) return out;

  out.ctrChange = out.ctrNow / out.ctrFirst - 1;
  if (out.cprFirst != null && out.cprNow != null) out.cprChange = out.cprNow / out.cprFirst - 1;
  out.status = "ok";
  if (out.spendRatio < R.spendHolds) return out; // budget already pulled back: not being worn out

  const ctrDown = out.ctrChange <= -R.ctrDrop;
  const cprUp = out.cprChange != null && out.cprChange >= R.cprRise;
  if (ctrDown && (cprUp || out.ctrChange <= -R.strongCtrDrop)) out.status = "fatigued";
  else if (ctrDown) out.status = "watch";
  return out;
}

// ---------- name tags ----------

// Agencies put the idea in the ad name ("UGC – Sara – offer v2"). Matching is
// case-insensitive; Latin words need word edges, Arabic ones are plain substrings.
export const TAGS: { key: string; re: RegExp }[] = [
  { key: "UGC", re: /\b(ugc|creators?|influencers?)\b|مؤثر|صانع محتوى|صناع المحتوى/i },
  { key: "Testimonial", re: /\b(testimonials?|reviews?|feedback)\b|تجربة عميل|آراء|رأي العملاء|تقييم/i },
  { key: "Offer", re: /\b(offers?|sale|discounts?|promo|coupon|deals?|bogo)\b|\d\s?%|عرض|خصم|تخفيض|كوبون/i },
  { key: "Reel / Story", re: /\b(reels?|stor(y|ies))\b|ريلز|ستوري/i },
  { key: "Carousel", re: /\b(carousel|slideshow)\b|كاروسيل/i },
  { key: "Static", re: /\b(static|image|photo|banner)\b|ستاتيك|صورة/i },
  { key: "Video", re: /\b(video|vid)\b|فيديو/i },
  { key: "Product", re: /\b(product|catalog(ue)?|dpa|dynamic)\b|منتج|كتالوج/i },
];
export const UNTAGGED = "Untagged";

export function tagsOf(name: string): string[] {
  return TAGS.filter((t) => t.re.test(name)).map((t) => t.key);
}

// ---------- gallery rows and what wins ----------

export type Agg = { spend: number; impressions: number; clicks: number; results: number; revenue: number };
export const ctr = (a: Agg) => (a.impressions > 0 ? a.clicks / a.impressions : NaN);
export const cpr = (a: Agg) => (a.results > 0 ? a.spend / a.results : NaN);
export const roas = (a: Agg) => (a.spend > 0 && a.revenue > 0 ? a.revenue / a.spend : NaN);

const add = (a: Agg, b: Agg): Agg => ({ spend: a.spend + b.spend, impressions: a.impressions + b.impressions, clicks: a.clicks + b.clicks, results: a.results + b.results, revenue: a.revenue + b.revenue });
const ZERO: Agg = { spend: 0, impressions: 0, clicks: 0, results: 0, revenue: 0 };
export const sumAgg = (list: Agg[]) => list.reduce(add, ZERO);

// How a client's ads are judged: by ROAS when they sell online, else by cost per result.
export type Metric = "roas" | "cpr";
export const metricFor = (total: Agg): Metric => (total.revenue > 0 ? "roas" : "cpr");

export const WIN = {
  minShare: 0.1, // a group needs this share of the client's creative spend to count
  minResults: 5,
  minEdge: 0.1, // and beat everything else by this much
  adMinShare: 0.03, // a single ad needs this share…
  adEdge: 0.2, // …and to be this much better than the client's average to be called a winner
} as const;

export type Group = Agg & { key: string; ads: number; ctr: number; cpr: number; roas: number };
export type Pattern = { dimension: "format" | "tag"; group: Group; metric: Metric; edge: number };

export function groupBy<T extends Agg>(list: T[], keys: (a: T) => string[]): Group[] {
  const map = new Map<string, { agg: Agg; ads: number }>();
  for (const a of list) {
    for (const k of keys(a)) {
      const g = map.get(k) ?? { agg: ZERO, ads: 0 };
      map.set(k, { agg: add(g.agg, a), ads: g.ads + 1 });
    }
  }
  return [...map].map(([key, g]) => ({ key, ads: g.ads, ...g.agg, ctr: ctr(g.agg), cpr: cpr(g.agg), roas: roas(g.agg) })).sort((a, b) => b.spend - a.spend);
}

// The group that clearly beats the rest of the client's ads, if any. `edge` is
// how much better: share cheaper per result, or share more revenue per spend.
export function winningGroup(groups: Group[], total: Agg, metric: Metric, skip: string[]): { group: Group; edge: number } | null {
  let best: { group: Group; edge: number } | null = null;
  for (const g of groups) {
    if (skip.includes(g.key) || g.spend < total.spend * WIN.minShare) continue;
    const others: Agg = { spend: total.spend - g.spend, impressions: 0, clicks: 0, results: total.results - g.results, revenue: total.revenue - g.revenue };
    let edge: number;
    if (metric === "cpr") {
      if (g.results < WIN.minResults || !(others.results > 0 && others.spend > 0)) continue;
      edge = 1 - g.cpr / (others.spend / others.results);
    } else {
      if (!(g.roas > 0) || !(others.spend > 0 && others.revenue > 0)) continue;
      edge = g.roas / (others.revenue / others.spend) - 1;
    }
    if (edge >= WIN.minEdge && (!best || edge > best.edge)) best = { group: g, edge };
  }
  return best;
}

// A single ad that is clearly doing better than the client's average.
export function isWinner(ad: Agg, total: Agg, metric: Metric): boolean {
  if (ad.spend < total.spend * WIN.adMinShare) return false;
  if (metric === "cpr") {
    if (ad.results < WIN.minResults || !(total.results > 0)) return false;
    return cpr(ad) <= (total.spend / total.results) * (1 - WIN.adEdge);
  }
  if (!(ad.revenue > 0) || !(total.revenue > 0)) return false;
  return roas(ad) >= (total.revenue / total.spend) * (1 + WIN.adEdge);
}
