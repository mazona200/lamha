// Product branding. Set these in Vercel once the name is final.
export const BRAND = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME ?? "Ads Dashboard",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "",
  // Legal entity named in the Terms and Privacy Policy.
  company: process.env.NEXT_PUBLIC_COMPANY_NAME ?? "",
};

// Reporting currencies an org can pick (MENA first).
export const CURRENCIES = ["EGP", "SAR", "AED", "KWD", "QAR", "BHD", "OMR", "JOD", "MAD", "USD", "EUR", "GBP"] as const;

export const TIMEZONES = [
  "Africa/Cairo",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Kuwait",
  "Asia/Qatar",
  "Asia/Bahrain",
  "Asia/Muscat",
  "Asia/Amman",
  "Africa/Casablanca",
  "Europe/London",
  "UTC",
] as const;

export function todayISO(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
