import { deliveryHero, type Market } from "./deliveryHero";

// HungerStation (developer.hungerstation.com/api-specifications): Saudi Arabia only.
export const HUNGERSTATION_MARKETS: Record<string, Market> = {
  sa: { name: "Saudi Arabia", currency: "SAR", timezone: "Asia/Riyadh" },
};

export const hungerstation = deliveryHero("hungerstation", "HungerStation", "https://hungerstation.partner.deliveryhero.io", HUNGERSTATION_MARKETS);
