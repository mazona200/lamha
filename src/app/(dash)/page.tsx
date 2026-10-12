import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RangeFilter } from "@/components/RangeFilter";
import { Report } from "@/components/Report";
import { requireSession } from "@/lib/auth";
import { clients, connections, getDb, syncRuns } from "@/lib/db";
import { parseRange } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  if (session.role === "client") {
    const [c] = session.clientId != null ? await getDb().select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/clients/${c.slug}` : "/login");
  }

  const range = parseRange(await searchParams);
  const db = getDb();
  const [conns, [lastRun]] = await Promise.all([
    db.select({ platform: connections.platform, status: connections.status }).from(connections),
    db.select().from(syncRuns).orderBy(desc(syncRuns.startedAt)).limit(1),
  ]);
  const broken = conns.filter((c) => c.status !== "connected");

  return (
    <main>
      <div className="page-head">
        <div>
          <h1>All clients</h1>
          <p className="muted">
            {range.label} · {lastRun?.finishedAt ? `Last synced ${lastRun.finishedAt.toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" })}` : "Not synced yet"}
          </p>
        </div>
        <RangeFilter range={range} basePath="/" />
      </div>

      {conns.length === 0 && (
        <div className="notice">
          No ad platforms connected yet. <Link href="/admin/connections">Connect Meta, Google, TikTok and Snapchat →</Link>
        </div>
      )}
      {broken.length > 0 && (
        <div className="notice err">
          {broken.length === 1 ? "One platform needs" : `${broken.length} platforms need`} attention, so some numbers may be out of date.{" "}
          <Link href="/admin/connections">Open Connections →</Link>
        </div>
      )}

      <Report range={range} filter={{}} showClients />
    </main>
  );
}
