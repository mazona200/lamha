import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { IconBolt, IconChart, IconEdit, IconGlobe, IconLock, IconUsers } from "@/components/icons";
import { Front } from "@/components/front/Front";
import { HeroPreview } from "@/components/HeroPreview";
import { PackageBuilder } from "@/components/PackageBuilder";
import { ALWAYS_INCLUDED, DEFAULT_PACKAGE } from "@/lib/plans";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { getSession } from "@/lib/auth";
import { BRAND, SITE } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

const FEATURES = [
  { icon: IconBolt, title: "Connect once, never export again", body: "Sign in with Meta, Google Ads, TikTok, Snapchat and Amazon Ads. Every client ad account is found and refreshed every morning." },
  { icon: IconChart, title: "One view across every client", body: "Spend, results, cost per result, CTR, CPC, CPM, revenue and ROAS — by client, platform and campaign, against the previous period." },
  { icon: IconUsers, title: "A login for each client", body: "Clients see their own live dashboard and nothing else. No more Monday-morning screenshot reports." },
  { icon: IconGlobe, title: "Built for MENA currencies", body: "Accounts in EGP, SAR, AED or USD are converted at daily rates into the one currency you report in." },
  { icon: IconEdit, title: "Everything else, by hand", body: "Influencers, LinkedIn, offline media or CRM sales — add them in a form or a CSV and they sit beside the synced data." },
  { icon: IconLock, title: "Read-only and private", body: "We only read ad performance. We never touch campaigns or budgets, and each agency's data is fully separate." },
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: { absolute: t("{brand} — ad reporting for agencies", { brand: BRAND.name }) },
    description: t("Every client's Meta, Google, TikTok, Snapchat and Amazon ads in one dashboard. Automatic daily sync, client logins, any currency."),
  };
}

export default async function Landing() {
  if (await getSession()) redirect("/app");
  if (SITE.isPrivate) return <Front />;
  const t = await getT();
  return (
    <div className="public backdrop theme-dark">
      <PublicHeader />
      <section className="hero">
        <span className="eyebrow">{t("Free during beta")}</span>
        <h1>{t("All your clients’ ads. One dashboard. Updated every morning.")}</h1>
        <p className="lead">
          {t("{brand} pulls Meta, Google, TikTok, Snapchat and Amazon ads for every client into one place — so your team stops building reports and your clients stop asking for them.", { brand: BRAND.name })}
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/signup" className="btn lg">{t("Create your agency workspace")}</Link>
          <Link href="/login" className="btn secondary lg">{t("Sign in")}</Link>
        </div>
        <p className="small subtle">{t("No credit card. Set up in about five minutes.")}</p>
        <HeroPreview />
      </section>

      <section className="section">
        <div className="features">
          {FEATURES.map((f) => (
            <div key={f.title} className="card feature">
              <span className="icon"><f.icon /></span>
              <h3 style={{ fontSize: 15 }}>{t(f.title)}</h3>
              <p>{t(f.body)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="big">{t("How it works")}</h2>
        <div className="features">
          {[
            ["1", "Create your workspace", "Pick your reporting currency and timezone."],
            ["2", "Connect your ad platforms", "One sign-in per platform finds every client account you manage."],
            ["3", "Invite your clients", "Each gets a login to their own always-current dashboard."],
          ].map(([n, title, b]) => (
            <div key={n} className="card feature">
              <span className="icon" style={{ fontWeight: 700 }}>{n}</span>
              <h3 style={{ fontSize: 15 }}>{t(title)}</h3>
              <p>{t(b)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="pricing">
        <h2 className="big" style={{ marginBottom: 8 }}>{t("Build your package")}</h2>
        <p className="muted" style={{ textAlign: "center", margin: "0 0 30px" }}>{t("Pay only for the platforms you run and the clients you manage. Free while we're in beta, no credit card.")}</p>
        <div className="card pkg-card">
          <PackageBuilder initial={DEFAULT_PACKAGE} cta />
          <div>
            <h3 className="small muted" style={{ margin: "0 0 8px" }}>{t("Every package includes")}</h3>
            <ul className="pkg-included">{ALWAYS_INCLUDED.map((f) => <li key={f}>{t(f)}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="section" style={{ textAlign: "center", display: "grid", gap: 16, justifyItems: "center" }}>
        <h2 className="big" style={{ marginBottom: 0 }}>{t("Stop building reports by hand.")}</h2>
        <Link href="/signup" className="btn lg">{t("Start free")}</Link>
      </section>
      <PublicFooter />
    </div>
  );
}
