// Everything is reported in this currency; spend in other currencies is
// converted at the daily rate.
export const REPORT_CURRENCY = (process.env.REPORT_CURRENCY ?? "EGP").toUpperCase();

// Dates ("today", "last 30 days") are computed in the agency's timezone.
export const REPORT_TIMEZONE = process.env.REPORT_TIMEZONE ?? "Africa/Cairo";

export function todayISO(timeZone = REPORT_TIMEZONE) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
