// One codebase, two sites. NEXT_PUBLIC_SITE picks which one a deployment is:
//   pace (default)  the public product: home page, sign-up, packages
//   dblshot         dblshot's own site: their name and logo, invited logins only
const SITES = {
  pace: { name: "Pace", isPrivate: false, company: "", supportEmail: "" },
  // company: the registered name, exactly as on the legal document and in Meta.
  dblshot: { name: "Dblshot", isPrivate: true, company: "دبل شوت للتسويق الالكتروني", supportEmail: "clients@dblshot.co" },
} as const;
export type SiteId = keyof typeof SITES;

const wanted = process.env.NEXT_PUBLIC_SITE || "pace";
// A typo must not turn a private site public, so an unknown value stops the build.
if (!Object.hasOwn(SITES, wanted)) throw new Error(`NEXT_PUBLIC_SITE is "${wanted}"; use ${Object.keys(SITES).join(" or ")}.`);
export const SITE = { id: wanted as SiteId, ...SITES[wanted as SiteId], assets: `/site/${wanted}` };

export const BRAND = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || SITE.name,
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || SITE.supportEmail,
  // Legal entity named in the Terms and Privacy Policy.
  company: process.env.NEXT_PUBLIC_COMPANY_NAME || SITE.company,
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
