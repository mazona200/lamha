import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotesButton, PlanButton, ShareButton } from "@/components/ClientTools";
import { CustomizeButton } from "@/components/CustomizeButton";
import { headers } from "next/headers";
import { todayISO } from "@/lib/config";
import { notesBetween } from "@/lib/pacing";
import { clientSummary } from "@/lib/summary";
import { FilterBar } from "@/components/FilterBar";
import { Report } from "@/components/Report";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { resolveView, RESULT_TYPES } from "@/lib/layout";
import { campaigns, parseFilter, parseRange, RANGE_PRESETS, totals } from "@/lib/queries";
import { SOURCE_ORDER, SourceChip } from "@/lib/sources";

export const dynamic = "force-dynamic";

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const { slug } = await params;
  const db = getDb();
  const [client] = await db.select().from(clients).where(and(eq(clients.orgId, org.id), eq(clients.slug, slug)));
  if (!client || !canSeeClient(session, client.id)) notFound();

  const sp = await searchParams;
  const [me] = await db.select({ layout: users.layout, design: users.design }).from(users).where(eq(users.id, session.userId));
  const design = { agencyTheme: org.theme, agencyColor: org.brandColor, agencyStyle: org.style ?? null, logo: org.logo, workspace: org.name, mine: me?.design ?? null };
  const view = resolveView(org.layout, me?.layout, session.role, client.layout);
  const range = parseRange(sp, org.timezone, view.range);
  const filter = { ...parseFilter(sp, org.id), clientIds: [client.id] };
  const accounts = await db.select().from(adAccounts).where(and(eq(adAccounts.orgId, org.id), eq(adAccounts.clientId, client.id)));
  const sources = SOURCE_ORDER.filter((s) => accounts.some((a) => a.platform === s));

  // Agency-only header tools: notes, WhatsApp summary.
  const staff = session.role !== "client";
  const [chartNotes, cur, prev, top] = staff
    ? await Promise.all([
        notesBetween(org.id, range.from, range.to, { clientId: client.id, isClient: false }),
        totals(range.from, range.to, filter),
        totals(range.prevFrom, range.prevTo, filter),
        campaigns(range.from, range.to, filter, 1),
      ])
    : [[], null, null, []];
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const summary =
    cur && prev
      ? clientSummary({ client: client.name, from: range.from, to: range.to, cur, prev, currency: org.currency, topCampaign: top[0]?.campaignName, url: `${origin}/app/clients/${client.slug}` })
      : { en: "", ar: "" };

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          {session.role !== "client" && (
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/app/clients">Clients</Link>
              <span>/</span>
            </nav>
          )}
          {session.role === "client" && <span className="eyebrow-line">Your dashboard</span>}
          <h1>{client.name}</h1>
          <p className="muted small">
            {accounts.length} ad account{accounts.length === 1 ? "" : "s"} · {org.currency} · results count{" "}
            {RESULT_TYPES.find((r) => r.key === client.resultType)?.label.toLowerCase()}
          </p>
        </div>
        {session.role !== "client" && (
          <div className="row">
            <ShareButton en={summary.en} ar={summary.ar} phone={client.whatsapp} ai={{ clientSlug: client.slug, from: range.from, to: range.to }} />
            <NotesButton notes={chartNotes} clients={[]} fixedClient={{ id: client.id, name: client.name }} today={todayISO(org.timezone)} />
            <PlanButton client={client} currency={org.currency} />
            <CustomizeButton session={session} view={view} workspaceLayout={org.layout} client={{ id: client.id, name: client.name, layout: client.layout }} design={design} />
          </div>
        )}
        {session.role === "client" && <CustomizeButton session={session} view={view} workspaceLayout={org.layout} design={design} />}
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={sources} showClients={false} />
      <Report range={range} filter={filter} currency={org.currency} mode="client" view={view} timeZone={org.timezone} isClient={session.role === "client"} />

      <section className="card">
        <div className="card-head">
          <h2>Ad accounts</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Source</th>
                <th scope="col">Currency</th>
                <th scope="col">Last updated</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td><SourceChip s={a.platform} /></td>
                  <td>{a.currency}</td>
                  <td className="muted">{a.lastError ? <span className="badge bad">Sync error</span> : dateTime(a.lastSyncedAt, org.timezone)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
