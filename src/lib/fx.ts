import { asc } from "drizzle-orm";
import { REPORT_CURRENCY, todayISO } from "./config";
import { fxRates, getDb } from "./db";

// Free daily rates (includes EGP). Attribution is shown in the dashboard footer.
const FX_URL = `https://open.er-api.com/v6/latest/${REPORT_CURRENCY}`;

export async function refreshFxRates() {
  const res = await fetch(FX_URL, { cache: "no-store" });
  const body = (await res.json()) as { result: string; rates?: Record<string, number> };
  if (body.result !== "success" || !body.rates) throw new Error("Exchange-rate service unavailable");
  const date = todayISO();
  const rows = Object.entries(body.rates).map(([currency, perBase]) => ({ date, currency, perBase }));
  await getDb()
    .insert(fxRates)
    .values(rows)
    .onConflictDoNothing();
}

// Returns a converter that uses the latest rate on or before each date (or the
// earliest known rate for dates before we started collecting).
export async function loadConverter() {
  const rows = await getDb().select().from(fxRates).orderBy(asc(fxRates.date));
  const byCurrency = new Map<string, { date: string; perBase: number }[]>();
  for (const r of rows) {
    const list = byCurrency.get(r.currency) ?? [];
    list.push({ date: r.date, perBase: r.perBase });
    byCurrency.set(r.currency, list);
  }
  return (amount: number, currency: string, date: string) => {
    if (!amount || currency.toUpperCase() === REPORT_CURRENCY) return amount;
    const list = byCurrency.get(currency.toUpperCase());
    if (!list?.length) throw new Error(`No exchange rate for ${currency}`);
    let rate = list[0].perBase;
    for (const r of list) {
      if (r.date > date) break;
      rate = r.perBase;
    }
    return amount / rate;
  };
}
