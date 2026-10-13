"use client";

import { createContext, useContext, useMemo } from "react";
import { dateLocale, makeT, type Lang, type T } from "./index";

const Ctx = createContext<Lang>("en");

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

export function useT(): T {
  const lang = useContext(Ctx);
  return useMemo(() => makeT(lang), [lang]);
}

export const useDateLocale = () => dateLocale(useContext(Ctx));
