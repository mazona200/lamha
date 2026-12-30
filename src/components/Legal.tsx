import { PublicFooter, PublicHeader } from "./PublicChrome";
import { BRAND } from "@/lib/config";
import { dateLocale } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";

// The date the legal pages last changed (UTC), shown as "30 December 2026" in English.
export const LEGAL_UPDATED_ON = "2026-12-30";
const legalDate = (locale: string) =>
  new Date(`${LEGAL_UPDATED_ON}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const LEGAL_UPDATED = legalDate("en-GB");

export async function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const lang = await getLang();
  const t = await getT();
  return (
    <div className="public backdrop theme-dark tpl tpl-flow">
      <PublicHeader />
      <article className="prose">
        <h1>{title}</h1>
        <p className="small subtle">{t("Last updated {date}", { date: legalDate(dateLocale(lang)) })}</p>
        {children}
      </article>
      <PublicFooter />
    </div>
  );
}

export async function Contact() {
  const t = await getT();
  return BRAND.supportEmail ? <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> : <span>{t("the support address shown in the app")}</span>;
}

// The marks around it keep an Arabic name in one piece inside an English sentence.
export const OPERATOR = `\u2068${BRAND.company || BRAND.name}\u2069`;
