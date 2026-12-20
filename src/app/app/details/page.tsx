import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomizeButton } from "@/components/CustomizeButton";
import { FilterBar } from "@/components/FilterBar";
import { Report } from "@/components/Report";
import { getOrg, requireSession } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { resolveView } from "@/lib/layout";
import { keepQuery, parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";
import { SOURCE_ORDER } from "@/lib/sources";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Details") };
}

// The deeper half of the overview: every metric, budget pacing, the daily
// breakdown, sources, funnel and campaigns, with the same filters.
export default async function Details({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const db = getDb();
  const sp = await searchParams;
  if (session.role === "client") {
    const [c] = session.clientId != null ? await db.select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/app/clients/${c.slug}/details${keepQuery(sp)}` : "/login");
  }

  const org = await getOrg(session.orgId);
  const t = await getT();
  const [me] = await db.select({ layout: users.layout, design: users.design }).from(users).where(eq(users.id, session.userId));
  const design = { agencyTheme: org.theme, agencyColor: org.brandColor, agencyStyle: org.style ?? null, logo: org.logo, workspace: org.name, mine: me?.design ?? null };
  const view = resolveView(org.layout, me?.layout, session.role);
  const range = parseRange(sp, org.timezone, view.range);
  const filter = parseFilter(sp, org.id);
  const [clientList, srcs] = await Promise.all([
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db.selectDistinct({ s: adAccounts.platform }).from(adAccounts).where(eq(adAccounts.orgId, org.id)),
  ]);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            <Link href={`/app${keepQuery(sp)}`}>{t("Overview")}</Link>
            <span>/</span>
          </nav>
          <h1>{t("Details")}</h1>
          <p className="muted small">{t("Every metric, budget pacing, day by day, sources, funnel and campaigns.")}</p>
        </div>
        <div className="row">
          <CustomizeButton session={session} view={view} workspaceLayout={org.layout} design={design} />
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={clientList} sources={SOURCE_ORDER.filter((s) => srcs.some((x) => x.s === s))} />
      <Report query={keepQuery(sp)} range={range} filter={filter} currency={org.currency} mode="agency" view={view} timeZone={org.timezone} isClient={false} page="details" />
    </main>
  );
}
