import Link from "next/link";
import { DesignPicker } from "@/components/DesignPicker";
import { getOrg, requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { saveDesign } from "../actions";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Make it yours") };
}

// Second step of sign-up: pick the workspace's look before entering the app.
export default async function Welcome() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const t = await getT();
  const [before, after = ""] = t("Make {workspace} yours").split("{workspace}");
  return (
    <main className="page" style={{ maxWidth: 1180 }}>
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Step 2 of 2 · Workspace created")}</span>
          <h1>
            {before}<span className="gradient-text">{org.name}</span>{after}
          </h1>
          <p className="muted">{t("Choose how your dashboard looks. Your clients see the same design when they log in. You can change it any time in Settings.")}</p>
        </div>
        <Link href="/app" className="btn ghost">{t("Skip for now")}</Link>
      </div>
      <section className="card card-pad">
        <DesignPicker
          action={saveDesign}
          initial={{ theme: org.theme === "auto" ? "dark" : org.theme, color: org.brandColor, logo: org.logo, style: org.style }}
          workspace={org.name}
          submitLabel={t("Save and open my dashboard")}
          next="/app"
        />
      </section>
    </main>
  );
}
