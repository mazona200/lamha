import { asc, count, eq, max } from "drizzle-orm";
import { cookies } from "next/headers";
import { ConnectionsView } from "@/components/ConnectionsView";
import { getOrg, requireAdmin } from "@/lib/auth";
import { adAccounts, clients, connections, getDb, stores } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Connections") };
}
// "Sync now" runs inside this page's server action.
export const maxDuration = 300;

export default async function Connections({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const sp = await searchParams;
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const db = getDb();
  const [rows, storeRows, clientRows, accounts, adRows, reason] = await Promise.all([
    db.select().from(connections).where(eq(connections.orgId, org.id)).orderBy(asc(connections.id)),
    db.select().from(stores).where(eq(stores.orgId, org.id)),
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db
      .select({ platform: adAccounts.platform, n: count(), last: max(adAccounts.lastSyncedAt) })
      .from(adAccounts)
      .where(eq(adAccounts.orgId, org.id))
      .groupBy(adAccounts.platform),
    db.select({ name: adAccounts.name, connectionId: adAccounts.connectionId, last: adAccounts.lastSyncedAt }).from(adAccounts).where(eq(adAccounts.orgId, org.id)).orderBy(asc(adAccounts.name)),
    cookies().then((jar) => jar.get("connect_error")?.value),
  ]);
  return <ConnectionsView rows={rows} storeRows={storeRows} clientRows={clientRows} accounts={accounts} adRows={adRows} reason={reason} sp={sp} timeZone={org.timezone} packageRaw={org.package} t={t} lang={lang} />;
}
