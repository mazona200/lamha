// Packages shown on the landing page, at sign-up and in Settings. Everything
// is free during the beta; the plan an agency picks is saved so billing can
// start from it later. PRICES ARE PLACEHOLDERS until Mazen and Ali set them.
export const PLAN_KEYS = ["starter", "growth", "agency"] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];
// "beta" = workspaces made before packages existed; treated like Agency.
export type OrgPlan = PlanKey | "beta";

export type Plan = {
  key: PlanKey;
  name: string;
  tagline: string;
  priceUsd: number; // per month after the beta
  clients: number | null; // null = unlimited
  seats: number | null; // team members (client logins are always free)
  features: string[];
  popular?: boolean;
};

export const PLANS: Plan[] = [
  {
    key: "starter",
    name: "Starter",
    tagline: "For freelancers and small teams",
    priceUsd: 29,
    clients: 5,
    seats: 2,
    features: ["Meta, Google, TikTok, Snapchat and Amazon", "Client logins", "PDF reports and WhatsApp summaries", "Arabic and English"],
  },
  {
    key: "growth",
    name: "Growth",
    tagline: "For growing agencies",
    priceUsd: 79,
    clients: 20,
    seats: 6,
    popular: true,
    features: ["Everything in Starter", "True ROAS from Shopify, WooCommerce, Salla and Zid", "Talabat, HungerStation and Noon Minutes", "Value ledger and client approvals", "Invoices and profit view"],
  },
  {
    key: "agency",
    name: "Agency",
    tagline: "For agencies running many brands",
    priceUsd: 199,
    clients: null,
    seats: null,
    features: ["Everything in Growth", "Unlimited clients and team", "Live war room for the office", "Prospect audit pages with your brand", "Priority support on WhatsApp"],
  },
];

export const isPlanKey = (v: unknown): v is PlanKey => (PLAN_KEYS as readonly string[]).includes(v as string);
export const planOf = (p: OrgPlan | string | null | undefined): Plan => PLANS.find((x) => x.key === p) ?? PLANS[PLANS.length - 1];
