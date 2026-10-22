import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreativesView } from "@/components/CreativesView";
import { FilterBar } from "@/components/FilterBar";
import { getOrg, requireSession } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { keepQuery, parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Creatives") };
}

// Every ad (Meta for now) with its picture and numbers, which ones are wearing
// out, and what wins for each client. Same range and client filters as the overview.
export default async function Creatives({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const db = getDb();
  const sp = await searchParams;
  if (session.role === "client") {
    const [c] = session.clientId != null ? await db.select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/app/clients/${c.slug}` : "/login");
  }

  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const range = parseRange(sp, org.timezone, "30d", lang);
  const filter = parseFilter(sp, org.id);
  const clientList = await db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name));

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            <Link href={`/app${keepQuery(sp)}`}>{t("Overview")}</Link>
            <span>/</span>
          </nav>
          <h1>{t("Creatives")}</h1>
          <p className="muted small">{t("Every ad with its picture and numbers, which ones are wearing out, and what works for each client.")}</p>
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={clientList} sources={["meta"]} />
      <CreativesView range={range} filter={filter} currency={org.currency} timeZone={org.timezone} sp={sp} basePath="/app/creatives" agency t={t} />
    </main>
  );
}
