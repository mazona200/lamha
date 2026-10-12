import { PublicFooter, PublicHeader } from "./PublicChrome";
import { BRAND } from "@/lib/config";

export const LEGAL_UPDATED = "12 October 2026";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="public backdrop theme-dark">
      <PublicHeader />
      <article className="prose">
        <h1>{title}</h1>
        <p className="small subtle">Last updated {LEGAL_UPDATED}</p>
        {children}
      </article>
      <PublicFooter />
    </div>
  );
}

export function Contact() {
  return BRAND.supportEmail ? <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> : <span>the support address shown in the app</span>;
}

export const OPERATOR = BRAND.company || BRAND.name;
