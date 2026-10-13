import Link from "next/link";
import { redirect } from "next/navigation";
import { IconBolt, IconChart, IconEdit, IconGlobe, IconLock, IconUsers } from "@/components/icons";
import { HeroPreview } from "@/components/HeroPreview";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { getSession } from "@/lib/auth";
import { BRAND } from "@/lib/config";

const FEATURES = [
  { icon: IconBolt, title: "Connect once, never export again", body: "Sign in with Meta, Google Ads, TikTok, Snapchat and Amazon Ads. Every client ad account is found and refreshed every morning." },
  { icon: IconChart, title: "One view across every client", body: "Spend, results, cost per result, CTR, CPC, CPM, revenue and ROAS — by client, platform and campaign, against the previous period." },
  { icon: IconUsers, title: "A login for each client", body: "Clients see their own live dashboard and nothing else. No more Monday-morning screenshot reports." },
  { icon: IconGlobe, title: "Built for MENA currencies", body: "Accounts in EGP, SAR, AED or USD are converted at daily rates into the one currency you report in." },
  { icon: IconEdit, title: "Everything else, by hand", body: "Influencers, LinkedIn, offline media or CRM sales — add them in a form or a CSV and they sit beside the synced data." },
  { icon: IconLock, title: "Read-only and private", body: "We only read ad performance. We never touch campaigns or budgets, and each agency's data is fully separate." },
];

export default async function Landing() {
  if (await getSession()) redirect("/app");
  return (
    <div className="public backdrop theme-dark">
      <PublicHeader />
      <section className="hero">
        <span className="eyebrow">Free during beta</span>
        <h1>All your clients’ ads. One dashboard. Updated every morning.</h1>
        <p className="lead">
          {BRAND.name} pulls Meta, Google, TikTok, Snapchat and Amazon ads for every client into one place — so your team stops building reports and your clients stop asking for them.
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/signup" className="btn lg">Create your agency workspace</Link>
          <Link href="/login" className="btn secondary lg">Sign in</Link>
        </div>
        <p className="small subtle">No credit card. Set up in about five minutes.</p>
        <HeroPreview />
      </section>

      <section className="section">
        <div className="features">
          {FEATURES.map((f) => (
            <div key={f.title} className="card feature">
              <span className="icon"><f.icon /></span>
              <h3 style={{ fontSize: 15 }}>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="big">How it works</h2>
        <div className="features">
          {[
            ["1", "Create your workspace", "Pick your reporting currency and timezone."],
            ["2", "Connect your ad platforms", "One sign-in per platform finds every client account you manage."],
            ["3", "Invite your clients", "Each gets a login to their own always-current dashboard."],
          ].map(([n, t, b]) => (
            <div key={n} className="card feature">
              <span className="icon" style={{ fontWeight: 700 }}>{n}</span>
              <h3 style={{ fontSize: 15 }}>{t}</h3>
              <p>{b}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" style={{ textAlign: "center", display: "grid", gap: 16, justifyItems: "center" }}>
        <h2 className="big" style={{ marginBottom: 0 }}>Stop building reports by hand.</h2>
        <Link href="/signup" className="btn lg">Start free</Link>
      </section>
      <PublicFooter />
    </div>
  );
}
