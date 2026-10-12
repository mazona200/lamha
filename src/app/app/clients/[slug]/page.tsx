import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomizeButton } from "@/components/CustomizeButton";
import { FilterBar } from "@/components/FilterBar";
import { Report } from "@/components/Report";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { resolveView, RESULT_TYPES } from "@/lib/layout";
import { parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";
import { updateClient } from "../../actions";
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
            <form action={updateClient} className="row" style={{ gap: 6, alignItems: "center" }}>
              <input type="hidden" name="id" value={client.id} />
              <input type="hidden" name="name" value={client.name} />
              <input type="hidden" name="keywords" value={client.matchKeywords} />
              <label className="small muted" htmlFor="resultType">Results =</label>
              <select id="resultType" name="resultType" defaultValue={client.resultType}>
                {RESULT_TYPES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
              <button className="btn secondary sm" type="submit">Apply</button>
            </form>
            <CustomizeButton session={session} view={view} workspaceLayout={org.layout} client={{ id: client.id, name: client.name, layout: client.layout }} design={design} />
          </div>
        )}
        {session.role === "client" && <CustomizeButton session={session} view={view} workspaceLayout={org.layout} design={design} />}
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={sources} showClients={false} />
      <Report range={range} filter={filter} currency={org.currency} mode="client" view={view} />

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
