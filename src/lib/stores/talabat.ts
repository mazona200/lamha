import { deliveryHero, type Market } from "./deliveryHero";

// Talabat (developer.talabat.com/api-specifications). Orders carry the country
// too, but a branch with no orders yet doesn't, so the agency picks it.
export const TALABAT_MARKETS: Record<string, Market> = {
  ae: { name: "UAE", currency: "AED", timezone: "Asia/Dubai" },
  kw: { name: "Kuwait", currency: "KWD", timezone: "Asia/Kuwait" },
  qa: { name: "Qatar", currency: "QAR", timezone: "Asia/Qatar" },
  bh: { name: "Bahrain", currency: "BHD", timezone: "Asia/Bahrain" },
  om: { name: "Oman", currency: "OMR", timezone: "Asia/Muscat" },
  jo: { name: "Jordan", currency: "JOD", timezone: "Asia/Amman" },
  iq: { name: "Iraq", currency: "IQD", timezone: "Asia/Baghdad" },
  eg: { name: "Egypt", currency: "EGP", timezone: "Africa/Cairo" },
};

export const talabat = deliveryHero("talabat", "Talabat", "https://talabat.partner.deliveryhero.io", TALABAT_MARKETS);
