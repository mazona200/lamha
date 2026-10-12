import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { RangeFilter } from "@/components/RangeFilter";
import { PlatformChip, Report } from "@/components/Report";
import { canSeeClient, requireSession } from "@/lib/auth";
import { adAccounts, clients, getDb } from "@/lib/db";
import { parseRange } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const session = await requireSession();
  const { slug } = await params;
  const db = getDb();
  const [client] = await db.select().from(clients).where(eq(clients.slug, slug));
  if (!client || !canSeeClient(session, client.id)) notFound();

  const range = parseRange(await searchParams);
  const accounts = await db.select().from(adAccounts).where(eq(adAccounts.clientId, client.id));

  return (
    <main>
      <div className="page-head">
        <div>
          <h1>{client.name}</h1>
          <p className="muted">
            {range.label} · {accounts.length} ad account{accounts.length === 1 ? "" : "s"}
          </p>
        </div>
        <RangeFilter range={range} basePath={`/clients/${client.slug}`} />
      </div>

      <Report range={range} filter={{ clientId: client.id }} showClients={false} />

      <section className="card">
        <div className="card-head">
          <h2>Ad accounts</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Account</th>
                <th>Platform</th>
                <th>Currency</th>
                <th>Last updated</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td><PlatformChip p={a.platform} /></td>
                  <td>{a.currency}</td>
                  <td className="muted">
                    {a.lastSyncedAt?.toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }) ?? "Waiting for first sync"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
