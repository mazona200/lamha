import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilterBar } from "@/components/FilterBar";
import { Report } from "@/components/Report";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { adAccounts, clients, getDb } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";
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
  const range = parseRange(sp, org.timezone);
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
            {accounts.length} ad account{accounts.length === 1 ? "" : "s"} · {org.currency}
          </p>
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={sources} showClients={false} />
      <Report range={range} filter={filter} currency={org.currency} mode="client" />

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
