import { BRAND } from "../config";
import { AR } from "./ar";

// Interface languages. English strings are the keys: t("Overview") returns the
// Arabic when there is one, otherwise the English, so nothing ever shows blank.
// Placeholders: t("{n} clients", { n: 3 }).
export const LANGS = ["en", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export type Dict = Record<string, string>;
export type T = (s: string, vars?: Record<string, string | number>) => string;

export const isLang = (v: unknown): v is Lang => v === "en" || v === "ar";
export const dirOf = (l: Lang) => (l === "ar" ? "rtl" : "ltr");
export const LANG_NAMES: Record<Lang, string> = { en: "English", ar: "العربية" };

export function translate(lang: Lang, s: string, vars?: Record<string, string | number>) {
  let out = lang === "ar" ? (AR[s] ?? s) : s;
  // The text is written for Pace; other sites show their own name.
  if (BRAND.name !== "Pace") out = out.replace(/\bPace\b/g, () => BRAND.name);
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return out;
}

export const makeT = (lang: Lang): T => (s, vars) => translate(lang, s, vars);

// Dates: Arabic month and day names with Western digits (what MENA business
// apps use), English otherwise.
export const dateLocale = (lang: Lang) => (lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB");
