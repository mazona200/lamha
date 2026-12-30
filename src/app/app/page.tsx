import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { DataHealthBanner } from "@/components/DataHealthBanner";
import { HomeStory } from "@/components/home/HomeStory";
import { getOrg, requireSession } from "@/lib/auth";
import { refreshIfStale } from "@/lib/autoRefresh";
import { clients, getDb } from "@/lib/db";
import { dataHealth } from "@/lib/health";
import { homeData } from "@/lib/home";
import { dateLocale } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

// Home: the whole agency on one screen. The detailed report is at /app/overview.
export default async function Home() {
  const session = await requireSession();
  if (session.role === "client") {
    const [c] = session.clientId != null ? await getDb().select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/app/clients/${c.slug}` : "/login");
  }
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  await refreshIfStale(org.id);
  const [data, health] = await Promise.all([homeData({ orgId: org.id, timeZone: org.timezone, currency: org.currency }, t), dataHealth(org.id)]);
  // Nothing to show yet: the overview has the set-up steps.
  if (!data) redirect("/app/overview");

  return (
    <main className="home-page">
      <HomeStory data={data} currency={org.currency} workspace={org.name} health={health.level !== "ok" && <DataHealthBanner health={health} isClient={false} canSync timeZone={org.timezone} locale={dateLocale(lang)} t={t} />} />
    </main>
  );
}
