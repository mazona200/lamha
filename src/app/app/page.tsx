import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BriefingGate } from "@/components/flow/BriefingGate";
import { FlowStage } from "@/components/flow/FlowStage";
import { DataHealthBanner } from "@/components/DataHealthBanner";
import { getOrg, requireSession } from "@/lib/auth";
import { refreshIfStale } from "@/lib/autoRefresh";
import { briefing } from "@/lib/briefing";
import { clients, getDb } from "@/lib/db";
import { flowData } from "@/lib/flow";
import { dataHealth } from "@/lib/health";
import { dateLocale } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

// Home: the money moving through every client. The report-style overview is at /app/overview.
export default async function Home() {
  const session = await requireSession();
  if (session.role === "client") {
    const [c] = session.clientId != null ? await getDb().select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/app/clients/${c.slug}` : "/login");
  }
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  await refreshIfStale(org.id);
  const [data, brief, health] = await Promise.all([
    flowData(org.id, org.timezone, t),
    briefing({ orgId: org.id, timeZone: org.timezone, currency: org.currency, isClient: false }, t),
    dataHealth(org.id),
  ]);
  // Nothing to draw yet: the overview has the set-up steps and wider date ranges.
  if (!data.nodes.length) redirect("/app/overview");

  return (
    <main className="page flow-page">
      <DataHealthBanner health={health} isClient={false} canSync timeZone={org.timezone} locale={dateLocale(lang)} t={t} />
      <FlowStage data={data} currency={org.currency} title={t("Where the money goes")}>
        <Link href="/app/briefing" className="btn">{t("Today’s briefing")}</Link>
        <Link href="/app/overview" className="btn secondary">{t("Full numbers")}</Link>
      </FlowStage>
      <BriefingGate brief={brief} />
    </main>
  );
}
