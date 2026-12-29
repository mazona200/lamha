import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { findings, portfolio } from "@/lib/audit";
import { brandCss } from "@/lib/branding";
import { BRAND, SITE } from "@/lib/config";
import { audits, getDb, orgs } from "@/lib/db";
import { money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

async function load(token: string) {
  if (!/^[\w-]{10,40}$/.test(token)) return null;
  const [row] = await getDb().select({ a: audits, org: orgs }).from(audits).innerJoin(orgs, eq(orgs.id, audits.orgId)).where(eq(audits.token, token));
  return row ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const t = await getT();
  const row = await load((await params).token);
  // Private to whoever has the link.
  return { title: row ? t("Ad audit for {prospect}", { prospect: row.a.prospect }) : t("Audit"), robots: { index: false, follow: false } };
}

const RESULT = { purchases: "Cost per purchase", leads: "Cost per lead", messages: "Cost per conversation" } as const;

// The page a prospect receives: their numbers, how they compare with the
// agency's own clients, what's costing them, and how to get in touch.
export default async function AuditPage({ params }: { params: Promise<{ token: string }> }) {
  const row = await load((await params).token);
  if (!row) notFound();
  const { a, org } = row;
  const t = await getT();
  const session = await getSession();
  // The agency opening its own link doesn't count as the prospect viewing it.
  if (session?.orgId !== org.id) await getDb().update(audits).set({ views: sql`${audits.views} + 1` }).where(eq(audits.id, a.id));

  const i = a.inputs;
  const p = await portfolio(org.id, org.timezone);
  const list = findings(i, p, a.currency, t);
  const cpr = i.results > 0 ? i.spend / i.results : NaN;
  const bench = p.cpr[i.resultType];
  const atStake = list.reduce((s, f) => s + (f.value ?? 0), 0);
  const wa = a.whatsapp ? `https://wa.me/${a.whatsapp}?text=${encodeURIComponent(t("Hi {agency}, I read the ad audit for {prospect}. Let's talk.", { agency: org.name, prospect: a.prospect }))}` : null;

  return (
    <div className="public backdrop theme-dark audit-page">
      {org.brandColor && <style dangerouslySetInnerHTML={{ __html: brandCss(org.brandColor) }} />}
      <header className="audit-top">
        {org.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={org.logo} alt={org.name} className="brand-logo on-light" style={{ maxHeight: 40 }} />
        ) : (
          <b style={{ fontSize: 18 }}>{org.name}</b>
        )}
        {wa && <a className="btn sm" href={wa} target="_blank" rel="noopener noreferrer">{t("Talk to us on WhatsApp")}</a>}
      </header>

      <section className="section audit-hero">
        <span className="eyebrow">{t("Ad audit")}</span>
        <h1>{t("What's holding {prospect}'s ads back", { prospect: a.prospect })}</h1>
        <p className="lead">{t("Prepared by {agency}, comparing your last month with the brands we manage today.", { agency: org.name })}</p>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="kpis">
          <div className="kpi"><div className="top"><span className="label">{t("Monthly ad spend")}</span></div><div className="value">{money(i.spend, a.currency, { compact: true })}</div></div>
          <div className="kpi">
            <div className="top"><span className="label">{t(RESULT[i.resultType])}</span></div>
            <div className="value">{money(cpr, a.currency)}</div>
            <div className="foot"><span className="prev">{bench ? t("Brands we manage: {value}", { value: money(bench, a.currency) }) : t("{n} results a month", { n: i.results })}</span></div>
          </div>
          {i.revenue != null && i.revenue > 0 && (
            <div className="kpi">
              <div className="top"><span className="label">{t("ROAS")}</span></div>
              <div className="value">{(i.revenue / i.spend).toFixed(2)}×</div>
              <div className="foot"><span className="prev">{p.roas ? t("Brands we manage: {value}", { value: `${p.roas.toFixed(2)}×` }) : ""}</span></div>
            </div>
          )}
          {atStake > 0 && (
            <div className="kpi primary">
              <div className="top"><span className="label">{t("At stake each month")}</span></div>
              <div className="value">{money(atStake, a.currency, { compact: true })}</div>
              <div className="foot"><span className="prev">{t("estimated")}</span></div>
            </div>
          )}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2 className="audit-h2">{t("What we found")}</h2>
        <div className="audit-findings">
          {list.length === 0 && <p className="muted">{t("Your numbers look healthy. The next step is growth: more reach at the same efficiency.")}</p>}
          {list.map((f, k) => (
            <div key={k} className={`card audit-finding ${f.tone}`}>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {a.note && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="card" style={{ padding: 24 }}>
            <h2 className="audit-h2" style={{ marginTop: 0 }}>{t("A note from {agency}", { agency: org.name })}</h2>
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{a.note}</p>
          </div>
        </section>
      )}

      <section className="section audit-cta">
        <h2 className="big" style={{ marginBottom: 8 }}>{t("Want us to fix this?")}</h2>
        <p className="muted" style={{ margin: "0 0 18px" }}>{t("We'll walk you through the numbers, no obligation.")}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          {wa && <a className="btn lg" href={wa} target="_blank" rel="noopener noreferrer">{t("Talk to us on WhatsApp")}</a>}
          {a.email && <a className="btn secondary lg" href={`mailto:${a.email}?subject=${encodeURIComponent(t("Ad audit for {prospect}", { prospect: a.prospect }))}`}>{t("Email us")}</a>}
        </div>
      </section>

      <footer className="audit-foot small subtle">
        {p.clients >= 3 ? t("Compared with {n} brands {agency} manages, last 90 days.", { n: p.clients, agency: org.name }) : t("Comparisons appear once the agency manages enough brands to compare fairly.")}{" "}
        {!SITE.isPrivate && <>{t("Made with")} <Link href="/">{BRAND.name}</Link></>}
      </footer>
    </div>
  );
}
