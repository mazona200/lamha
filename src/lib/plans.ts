// Build-your-own packages: an agency picks the platforms it runs and how many
// clients it manages, and the price follows. Everything is free during the
// beta; the choice is saved so billing can start from it later.
// THE RATE AND BRACKET ARE PLACEHOLDERS until Mazen and Ali set the prices.
export const PRICE_PER_PLATFORM_PER_BRACKET_USD = 5;
export const CLIENTS_PER_BRACKET = 5;
export const MAX_CLIENTS = 100; // the slider's top; more is "100+" (talk to us)

export const PACKAGE_SOURCES = [
  { key: "meta", label: "Meta", detail: "Facebook & Instagram" },
  { key: "google", label: "Google Ads", detail: "Search, YouTube, Performance Max" },
  { key: "tiktok", label: "TikTok", detail: "TikTok Ads" },
  { key: "snapchat", label: "Snapchat", detail: "Snap Ads" },
  { key: "amazon", label: "Amazon Ads", detail: "Sponsored ads, Egypt, UAE, Saudi" },
  { key: "delivery", label: "Delivery apps", detail: "Talabat, HungerStation, Noon Minutes" },
  { key: "stores", label: "Stores (true ROAS)", detail: "Shopify, WooCommerce, Salla, Zid" },
] as const;
export type PackageSource = (typeof PACKAGE_SOURCES)[number]["key"];
export type Package = { platforms: PackageSource[]; clients: number };

// Included whatever the package.
export const ALWAYS_INCLUDED = [
  "Unlimited team members and client logins",
  "PDF reports and WhatsApp summaries",
  "Value ledger and client approvals",
  "Live war room and prospect audits",
  "Arabic and English",
];

export const DEFAULT_PACKAGE: Package = { platforms: ["meta", "tiktok"], clients: 10 };

const isSource = (v: unknown): v is PackageSource => PACKAGE_SOURCES.some((s) => s.key === v);

export function cleanPackage(raw: { platforms?: unknown; clients?: unknown } | null | undefined): Package | null {
  if (!raw) return null;
  const list = Array.isArray(raw.platforms) ? raw.platforms : [];
  const platforms = PACKAGE_SOURCES.map((s) => s.key).filter((k) => list.includes(k)) as PackageSource[];
  const clients = Math.round(Number(raw.clients));
  if (!platforms.length || !Number.isFinite(clients) || clients < 1) return null;
  return { platforms, clients: Math.min(clients, MAX_CLIENTS + 1) };
}

// From a submitted form: platforms checkboxes + a clients number.
export function packageFromForm(fd: FormData): Package | null {
  return cleanPackage({ platforms: fd.getAll("platforms").map(String).filter(isSource), clients: fd.get("clients") });
}

// From a link like /signup?platforms=meta,tiktok&clients=12.
export function packageFromQuery(platforms?: string, clients?: string): Package {
  return cleanPackage({ platforms: (platforms ?? "").split(","), clients }) ?? DEFAULT_PACKAGE;
}

export const brackets = (clients: number) => Math.max(1, Math.ceil(clients / CLIENTS_PER_BRACKET));

// Monthly price after the beta; null = above the slider, priced by hand.
export function monthlyPrice(p: Package): number | null {
  if (p.clients > MAX_CLIENTS) return null;
  return p.platforms.length * brackets(p.clients) * PRICE_PER_PLATFORM_PER_BRACKET_USD;
}

// Which package source an ad account's platform falls under.
export function sourceOfPlatform(platform: string): PackageSource | null {
  if (platform === "talabat" || platform === "hungerstation" || platform === "noonminutes") return "delivery";
  return isSource(platform) ? platform : null;
}
