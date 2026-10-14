import { dateLocale, type Lang } from "./i18n";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const two = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function money(n: number, currency: string, opts: { compact?: boolean } = {}) {
  if (!Number.isFinite(n)) return "–";
  const v = opts.compact && Math.abs(n) >= 10_000 ? compact.format(n) : Math.abs(n) < 100 ? two.format(n) : whole.format(n);
  return `${currency} ${v}`;
}

export function count(n: number) {
  if (!Number.isFinite(n)) return "–";
  return Math.abs(n) >= 100_000 ? compact.format(n) : whole.format(n);
}

export function pct(n: number, digits = 2) {
  return Number.isFinite(n) ? `${(n * 100).toFixed(digits)}%` : "–";
}

export function ratio(n: number) {
  return Number.isFinite(n) && n > 0 ? `${n.toFixed(2)}×` : "–";
}

export function safeDiv(a: number, b: number) {
  return b ? a / b : NaN;
}

// Relative change vs the previous period, or null when there's nothing to compare.
export function change(cur: number, prev: number) {
  if (!prev || !Number.isFinite(cur) || !Number.isFinite(prev)) return null;
  return (cur - prev) / prev;
}

export function shortDate(iso: string, lang: Lang = "en") {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(dateLocale(lang), { day: "numeric", month: "short", timeZone: "UTC" });
}

export function dateTime(d: Date | null | undefined, timeZone: string, lang: Lang = "en") {
  return d ? d.toLocaleString(dateLocale(lang), { timeZone, dateStyle: "medium", timeStyle: "short" }) : "—";
}
