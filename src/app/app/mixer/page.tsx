import Link from "next/link";
import { notFound } from "next/navigation";
import { Mixer } from "@/components/flow/Mixer";
import { getOrg, requireSession } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { mixerData } from "@/lib/mixer";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: (await getT())("Mixer") };
}

export default async function MixerPage() {
  const session = await requireSession();
  if (session.role === "client") notFound();
  const org = await getOrg(session.orgId);
  const t = await getT();
  const channels = await mixerData(org.id, org.timezone, t);
  return (
    <main className="page mix-page">
      {channels.length ? (
        <Mixer channels={channels} currency={org.currency} canSave={session.role === "owner" || session.role === "admin"} />
      ) : (
        <div className="card empty">
          <h2>{t("No budgets to mix yet")}</h2>
          <p>{t("Add a client with a monthly budget, or give an ad account to a client, and it appears here.")}</p>
          <Link href="/app/team" className="btn">{t("Team & client logins")}</Link>
        </div>
      )}
    </main>
  );
}
