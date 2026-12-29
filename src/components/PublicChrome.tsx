import Link from "next/link";
import { Fragment } from "react";
import { setPublicLang } from "@/app/lang-actions";
import { BRAND, SITE } from "@/lib/config";
import { LANG_NAMES } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { BrandMark } from "./BrandMark";

// Puts React nodes into a translated sentence: rich(t("Read the {link}."), { link: <Link …/> }).
// Keeps whole sentences translatable when part of them is a link or bold text.
export function rich(text: string, nodes: Record<string, React.ReactNode>) {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const m = /^\{(\w+)\}$/.exec(part);
    return <Fragment key={i}>{m && m[1] in nodes ? nodes[m[1]] : part}</Fragment>;
  });
}

export async function PublicHeader({ minimal = false }: { minimal?: boolean }) {
  const lang = await getLang();
  const t = await getT();
  const other = lang === "ar" ? "en" : "ar";
  return (
    <header className="public-nav">
      <Link href="/" className="brand" style={{ padding: 0 }}>
        <BrandMark />
        <span className="brand-name">{BRAND.name}</span>
      </Link>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <form action={setPublicLang}>
          <input type="hidden" name="lang" value={other} />
          <button type="submit" className="btn ghost" lang={other}>{LANG_NAMES[other]}</button>
        </form>
        {!minimal && (
          <nav aria-label={t("Account")}>
            <Link href="/login" className="btn ghost">{t("Sign in")}</Link>
            {!SITE.isPrivate && <Link href="/signup" className="btn">{t("Start free")}</Link>}
          </nav>
        )}
      </div>
    </header>
  );
}

export async function PublicFooter() {
  const t = await getT();
  return (
    <footer className="public-foot">
      <span>© {new Date().getFullYear()} {BRAND.company || BRAND.name}</span>
      <Link href="/privacy">{t("Privacy")}</Link>
      <Link href="/terms">{t("Terms")}</Link>
      <Link href="/data-deletion">{t("Data deletion")}</Link>
      {BRAND.supportEmail && <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>}
    </footer>
  );
}
