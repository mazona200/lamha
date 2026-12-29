import "server-only";
import { addDays, todayISO } from "./config";
import { daily, totals, type Filter } from "./queries";
import { makeT, type T } from "./i18n";

export type PlannerModel = {
  ok: boolean;
  reason?: string;
  spend30: number; // last 30 complete days
  results30: number;
  // results ∝ spend^b: b < 1 means each extra pound buys a little less.
  b: number;
  // How well that curve fits the daily data (0–1).
  r2: number;
  days: number;
};

const LOOKBACK = 60;
const MIN_DAYS = 14;

// Fits ln(results) = ln(a) + b·ln(spend) over recent days with both spend and
// results. b is kept within 0.2–1 (no "spend more, results grow faster").
export async function plannerModel(filter: Filter, timeZone: string, t: T = makeT("en")): Promise<PlannerModel> {
  const to = addDays(todayISO(timeZone), -1);
  const [rows, last30] = await Promise.all([daily(addDays(to, -(LOOKBACK - 1)), to, filter), totals(addDays(to, -29), to, filter)]);
  return fitPlanner(rows, last30, t);
}

// The fit on its own, for callers that already have the daily rows (lib/mixer.ts).
export function fitPlanner(rows: { spend: number; conversions: number }[], last30: { spend: number; conversions: number }, t: T = makeT("en")): PlannerModel {
  const pts = rows.filter((r) => r.spend > 0 && r.conversions > 0).map((r) => [Math.log(r.spend), Math.log(r.conversions)] as const);
  const base = { spend30: last30.spend, results30: last30.conversions, days: pts.length };
  if (last30.spend <= 0 || last30.conversions <= 0) return { ok: false, reason: t("Needs some spend and results in the last 30 days."), b: 1, r2: 0, ...base };
  if (pts.length < MIN_DAYS) return { ok: false, reason: t("Needs at least {min} days with results (has {n}).", { min: MIN_DAYS, n: pts.length }), b: 1, r2: 0, ...base };

  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const [x, y] of pts) {
    sxx += (x - mx) ** 2;
    sxy += (x - mx) * (y - my);
    syy += (y - my) ** 2;
  }
  // Spend that never changes can't show how results respond to it.
  if (sxx < 1e-6) return { ok: false, reason: t("Spend has been flat, so there’s nothing to learn from yet."), b: 1, r2: 0, ...base };
  const raw = sxy / sxx;
  const b = Math.min(1, Math.max(0.2, raw));
  const r2 = syy > 0 ? Math.max(0, Math.min(1, (sxy * sxy) / (sxx * syy))) : 0;
  return { ok: true, b, r2, ...base };
}
