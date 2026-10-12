import { asc } from "drizzle-orm";
import { todayISO } from "./config";
import { fxRates, getDb } from "./db";

// Free daily rates. Attribution is shown in the app footer.
const FX_URL = "https://open.er-api.com/v6/latest/USD";

export async function refreshFxRates() {
  const res = await fetch(FX_URL, { cache: "no-store" });
  const body = (await res.json()) as { result: string; rates?: Record<string, number> };
  if (body.result !== "success" || !body.rates) throw new Error("Exchange-rate service unavailable");
  const date = todayISO("UTC");
  const rows = Object.entries(body.rates).map(([currency, perUsd]) => ({ date, currency, perUsd }));
  await getDb().insert(fxRates).values(rows).onConflictDoNothing();
}

export type Converter = (amount: number, from: string, date: string) => number;

// Returns a converter into `to` that uses the latest rate on or before each
// date (or the earliest known rate for dates before we started collecting).
export async function loadConverter(to: string): Promise<Converter> {
  const rows = await getDb().select().from(fxRates).orderBy(asc(fxRates.date));
  const byCurrency = new Map<string, { date: string; perUsd: number }[]>();
  for (const r of rows) {
    const list = byCurrency.get(r.currency) ?? [];
    list.push({ date: r.date, perUsd: r.perUsd });
    byCurrency.set(r.currency, list);
  }
  const rateOn = (currency: string, date: string) => {
    if (currency === "USD") return 1;
    const list = byCurrency.get(currency);
    if (!list?.length) throw new Error(`No exchange rate for ${currency}`);
    let rate = list[0].perUsd;
    for (const r of list) {
      if (r.date > date) break;
      rate = r.perUsd;
    }
    return rate;
  };
  const target = to.toUpperCase();
  return (amount, from, date) => {
    const src = from.toUpperCase();
    if (!amount || src === target) return amount;
    return (amount / rateOn(src, date)) * rateOn(target, date);
  };
}
