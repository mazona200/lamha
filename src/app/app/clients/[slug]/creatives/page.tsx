import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CreativesView } from "@/components/CreativesView";
import { FilterBar } from "@/components/FilterBar";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { keepQuery, parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Creatives") };
}

export default async function ClientCreatives({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const { slug } = await params;
  if (session.role === "client") redirect(`/app/clients/${slug}`);
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const db = getDb();
  const [client] = await db.select().from(clients).where(and(eq(clients.orgId, org.id), eq(clients.slug, slug)));
  if (!client || !canSeeClient(session, client.id)) notFound();

  const sp = await searchParams;
  const range = parseRange(sp, org.timezone, "30d", lang);
  const filter = { ...parseFilter(sp, org.id), clientIds: [client.id] };

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            <Link href="/app/clients">{t("Clients")}</Link>
            <span>/</span>
            <Link href={`/app/clients/${client.slug}${keepQuery(sp)}`}>{client.name}</Link>
            <span>/</span>
          </nav>
          <h1>{t("Creatives")}</h1>
          <p className="muted small">{t("Every ad with its picture and numbers, which ones are wearing out, and what works for {client}.", { client: client.name })}</p>
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={["meta"]} showClients={false} />
      <CreativesView range={range} filter={filter} currency={org.currency} timeZone={org.timezone} sp={sp} basePath={`/app/clients/${client.slug}/creatives`} agency={false} t={t} />
    </main>
  );
}
