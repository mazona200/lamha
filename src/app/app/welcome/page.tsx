import Link from "next/link";
import { DesignPicker } from "@/components/DesignPicker";
import { getOrg, requireAdmin } from "@/lib/auth";
import { saveDesign } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Make it yours" };

// Second step of sign-up: pick the workspace's look before entering the app.
export default async function Welcome() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  return (
    <main className="page" style={{ maxWidth: 1180 }}>
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">Step 2 of 2 · Workspace created</span>
          <h1>
            Make <span className="gradient-text">{org.name}</span> yours
          </h1>
          <p className="muted">Choose how your dashboard looks. Your clients see the same design when they log in. You can change it any time in Settings.</p>
        </div>
        <Link href="/app" className="btn ghost">Skip for now</Link>
      </div>
      <section className="card card-pad">
        <DesignPicker
          action={saveDesign}
          initial={{ theme: org.theme === "auto" ? "dark" : org.theme, color: org.brandColor, logo: org.logo, style: org.style }}
          workspace={org.name}
          submitLabel="Save and open my dashboard"
          next="/app"
        />
      </section>
    </main>
  );
}
