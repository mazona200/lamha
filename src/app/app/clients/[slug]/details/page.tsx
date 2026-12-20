import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomizeButton } from "@/components/CustomizeButton";
import { FilterBar } from "@/components/FilterBar";
import { Report } from "@/components/Report";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { resolveView } from "@/lib/layout";
import { keepQuery, parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";
import { SOURCE_ORDER, SourceChip } from "@/lib/sources";

export const dynamic = "force-dynamic";

// One client's deeper numbers (the client page itself stays short).
export default async function ClientDetails({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const { slug } = await params;
  const db = getDb();
  const [client] = await db.select().from(clients).where(and(eq(clients.orgId, org.id), eq(clients.slug, slug)));
  if (!client || !canSeeClient(session, client.id)) notFound();

  const sp = await searchParams;
  const [me] = await db.select({ layout: users.layout, design: users.design }).from(users).where(eq(users.id, session.userId));
  const design = { agencyTheme: org.theme, agencyColor: org.brandColor, agencyStyle: org.style ?? null, logo: org.logo, workspace: org.name, mine: me?.design ?? null };
  const view = resolveView(org.layout, me?.layout, session.role, client.layout);
  const range = parseRange(sp, org.timezone, view.range, lang);
  const filter = { ...parseFilter(sp, org.id), clientIds: [client.id] };
  const accounts = await db.select().from(adAccounts).where(and(eq(adAccounts.orgId, org.id), eq(adAccounts.clientId, client.id)));
  const sources = SOURCE_ORDER.filter((s) => accounts.some((a) => a.platform === s));
  const staff = session.role !== "client";

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            {staff && (
              <>
                <Link href="/app/clients">{t("Clients")}</Link>
                <span>/</span>
              </>
            )}
            <Link href={`/app/clients/${client.slug}${keepQuery(sp)}`}>{client.name}</Link>
            <span>/</span>
          </nav>
          <h1>{t("Details")}</h1>
          <p className="muted small">{t("Every metric, budget pacing, day by day, sources, funnel, campaigns and ad accounts.")}</p>
        </div>
        <div className="row">
          <CustomizeButton session={session} view={view} workspaceLayout={org.layout} client={staff ? { id: client.id, name: client.name, layout: client.layout } : undefined} design={design} />
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={sources} showClients={false} />
      <Report query={keepQuery(sp)} range={range} filter={filter} currency={org.currency} mode="client" view={view} timeZone={org.timezone} isClient={!staff} page="details" />

      <section className="card">
        <div className="card-head">
          <h2>{t("Ad accounts")}</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{t("Account")}</th>
                <th scope="col">{t("Source")}</th>
                <th scope="col">{t("Currency")}</th>
                <th scope="col">{t("Last updated")}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td><SourceChip s={a.platform} t={t} /></td>
                  <td>{a.currency}</td>
                  <td className="muted">{a.lastError ? <span className="badge bad">{t("Sync error")}</span> : dateTime(a.lastSyncedAt, org.timezone, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
