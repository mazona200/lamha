import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotesButton, PlanButton, ShareButton } from "@/components/ClientTools";
import { CustomizeButton } from "@/components/CustomizeButton";
import { DataHealthBanner } from "@/components/DataHealthBanner";
import { headers } from "next/headers";
import { todayISO } from "@/lib/config";
import { notesBetween } from "@/lib/pacing";
import { clientSummary } from "@/lib/summary";
import { FilterBar } from "@/components/FilterBar";
import { BriefingGate } from "@/components/flow/BriefingGate";
import { FlowStage } from "@/components/flow/FlowStage";
import { briefing } from "@/lib/briefing";
import { flowData } from "@/lib/flow";
import { Report } from "@/components/Report";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { refreshIfStale } from "@/lib/autoRefresh";
import { adAccounts, clients, getDb, stores, users } from "@/lib/db";
import { dataHealth } from "@/lib/health";
import { dateLocale } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { resolveView, RESULT_TYPES } from "@/lib/layout";
import { campaigns, keepQuery, parseFilter, parseRange, RANGE_PRESETS, totals } from "@/lib/queries";
import { SOURCE_ORDER } from "@/lib/sources";
import { TruthCard } from "@/components/TruthCard";
import { Approvals } from "@/components/Approvals";
import { truthByClient, unsettled } from "@/lib/truth";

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
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const { slug } = await params;
  const db = getDb();
  const [client] = await db.select().from(clients).where(and(eq(clients.orgId, org.id), eq(clients.slug, slug)));
  if (!client || !canSeeClient(session, client.id)) notFound();

  const sp = await searchParams;
  await refreshIfStale(org.id);
  const [me] = await db.select({ layout: users.layout, design: users.design }).from(users).where(eq(users.id, session.userId));
  const design = { agencyTheme: org.theme, agencyColor: org.brandColor, agencyStyle: org.style ?? null, logo: org.logo, workspace: org.name, mine: me?.design ?? null };
  const view = resolveView(org.layout, me?.layout, session.role, client.layout);
  const range = parseRange(sp, org.timezone, view.range, lang);
  const filter = { ...parseFilter(sp, org.id), clientIds: [client.id] };
  const accounts = await db.select().from(adAccounts).where(and(eq(adAccounts.orgId, org.id), eq(adAccounts.clientId, client.id)));
  const sources = SOURCE_ORDER.filter((s) => accounts.some((a) => a.platform === s));
  const [health, flow, brief] = await Promise.all([
    dataHealth(org.id, [client.id]),
    flowData(org.id, org.timezone, t, client.id),
    session.role === "client" ? briefing({ orgId: org.id, timeZone: org.timezone, currency: org.currency, clientId: client.id, isClient: true }, t) : null,
  ]);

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
  // True ROAS, for the agency only, when this client's store is connected.
  const hasStore = staff && (await db.select({ id: stores.id }).from(stores).where(and(eq(stores.orgId, org.id), eq(stores.clientId, client.id))).limit(1)).length > 0;
  const truth = hasStore ? (await truthByClient(org.id, range.from, range.to, [client.id])).get(client.id) : undefined;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const summary =
    cur && prev
      ? clientSummary({ client: client.name, from: range.from, to: range.to, cur, prev, currency: org.currency, topCampaign: top[0]?.campaignName, url: `${origin}/app/clients/${client.slug}` })
      : { en: "", ar: "" };

  return (
    <main className="page">
      {flow.nodes.length > 0 && (
        <FlowStage data={flow} currency={org.currency} title={client.name}>
          {session.role === "client" && <Link href="/app/briefing" className="btn">{t("Today’s briefing")}</Link>}
          <a href="#numbers" className="btn secondary">{t("Full numbers")}</a>
        </FlowStage>
      )}
      {brief && flow.nodes.length > 0 && <BriefingGate brief={brief} />}
      <div className="page-head" id="numbers">
        <div className="titles">
          {session.role !== "client" && (
            <nav className="crumbs" aria-label={t("Breadcrumb")}>
              <Link href="/app/clients">{t("Clients")}</Link>
              <span>/</span>
            </nav>
          )}
          {session.role === "client" && <span className="eyebrow-line">{t("Your dashboard")}</span>}
          {flow.nodes.length > 0 ? <h2 className="page-h2">{t("Full numbers")}</h2> : <h1>{client.name}</h1>}
          <p className="muted small">
            {t(accounts.length === 1 ? "{n} ad account · {currency} · results count {type}" : "{n} ad accounts · {currency} · results count {type}", {
              n: accounts.length,
              currency: org.currency,
              type: t(RESULT_TYPES.find((r) => r.key === client.resultType)?.label ?? "").toLowerCase(),
            })}
          </p>
        </div>
        {session.role !== "client" && (
          <div className="row">
            <Link href={`/app/clients/${client.slug}/creatives${keepQuery(sp)}`} className="btn secondary">{t("Creatives")}</Link>
            <Link href={`/app/clients/${client.slug}/report`} className="btn secondary">{t("PDF report")}</Link>
            <ShareButton en={summary.en} ar={summary.ar} phone={client.whatsapp} ai={{ clientSlug: client.slug, from: range.from, to: range.to }} />
            <NotesButton notes={chartNotes} clients={[]} fixedClient={{ id: client.id, name: client.name }} today={todayISO(org.timezone)} />
            <PlanButton client={client} currency={org.currency} />
            <CustomizeButton session={session} view={view} workspaceLayout={org.layout} client={{ id: client.id, name: client.name, layout: client.layout }} design={design} />
          </div>
        )}
        {session.role === "client" && (
          <div className="row">
            <Link href={`/app/clients/${client.slug}/report`} className="btn secondary">{t("PDF report")}</Link>
            <CustomizeButton session={session} view={view} workspaceLayout={org.layout} design={design} />
          </div>
        )}
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={sources} showClients={false} />
      {session.role === "client" && <Approvals orgId={org.id} client={client} isClient currency={org.currency} timeZone={org.timezone} lang={lang} t={t} appUrl={origin} />}
      {hasStore && truth && <TruthCard truth={truth} currency={org.currency} t={t} unsettled={unsettled(range, org.timezone)} />}
      <DataHealthBanner health={health} isClient={session.role === "client"} canSync={session.role !== "client"} timeZone={org.timezone} locale={dateLocale(lang)} t={t} />
      <Report range={range} filter={filter} currency={org.currency} mode="client" view={view} timeZone={org.timezone} isClient={session.role === "client"} detailsHref={`/app/clients/${client.slug}/details${keepQuery(sp)}`} query={keepQuery(sp)} syncedAt={org.lastSyncedAt} incomplete={health.level !== "ok"} />
      {staff && <Approvals orgId={org.id} client={client} isClient={false} currency={org.currency} timeZone={org.timezone} lang={lang} t={t} appUrl={origin} />}

    </main>
  );
}
