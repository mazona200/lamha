import { and, asc, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NotesButton } from "@/components/ClientTools";
import { CustomizeButton } from "@/components/CustomizeButton";
import { DataHealthBanner } from "@/components/DataHealthBanner";
import { todayISO } from "@/lib/config";
import { notesBetween } from "@/lib/pacing";
import { FilterBar } from "@/components/FilterBar";
import { Report } from "@/components/Report";
import { getOrg, requireSession } from "@/lib/auth";
import { refreshIfStale } from "@/lib/autoRefresh";
import { adAccounts, clients, connections, getDb, manualEntries, syncRuns, users } from "@/lib/db";
import { change, count as fmtCount, dateTime, money, safeDiv } from "@/lib/format";
import { dataHealth } from "@/lib/health";
import { dateLocale, type T } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { resolveView } from "@/lib/layout";
import { keepQuery, parseFilter, parseRange, RANGE_PRESETS, totals } from "@/lib/queries";
import { SOURCE_ORDER } from "@/lib/sources";

export const dynamic = "force-dynamic";

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const db = getDb();
  if (session.role === "client") {
    const [c] = session.clientId != null ? await db.select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/app/clients/${c.slug}` : "/login");
  }

  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const sp = await searchParams;
  await refreshIfStale(org.id);
  const [me] = await db.select({ layout: users.layout, design: users.design }).from(users).where(eq(users.id, session.userId));
  const design = { agencyTheme: org.theme, agencyColor: org.brandColor, agencyStyle: org.style ?? null, logo: org.logo, workspace: org.name, mine: me?.design ?? null };
  const view = resolveView(org.layout, me?.layout, session.role);
  const range = parseRange(sp, org.timezone, view.range, lang);
  const filter = parseFilter(sp, org.id);

  const [conns, [lastRun], clientList, srcs, [{ n: manualCount }], [{ n: loginCount }]] = await Promise.all([
    db.select().from(connections).where(eq(connections.orgId, org.id)),
    db.select().from(syncRuns).where(eq(syncRuns.orgId, org.id)).orderBy(desc(syncRuns.startedAt)).limit(1),
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db.selectDistinct({ s: adAccounts.platform }).from(adAccounts).where(eq(adAccounts.orgId, org.id)),
    db.select({ n: count() }).from(manualEntries).where(eq(manualEntries.orgId, org.id)),
    db.select({ n: count() }).from(users).where(and(eq(users.orgId, org.id), eq(users.role, "client"))),
  ]);
  const health = await dataHealth(org.id);
  const chartNotes = await notesBetween(org.id, range.from, range.to, { isClient: false });
  const hasData = conns.length > 0 || manualCount > 0 || srcs.length > 0;
  // The glance: what was spent in the chosen period, how it compares, what it bought.
  const [cur, prev] = hasData ? await Promise.all([totals(range.from, range.to, filter), totals(range.prevFrom, range.prevTo, filter)]) : [null, null];
  const glance: string[] = [];
  if (cur && prev) {
    const d = prev.spend > 0 ? change(cur.spend, prev.spend) : null;
    if (d != null) {
      const pct = Math.abs(Math.round(d * 100));
      glance.push(pct === 0 ? t("About the same as the period before.") : d > 0 ? t("{pct}% more than the period before.", { pct }) : t("{pct}% less than the period before.", { pct }));
    }
    if (cur.conversions > 0) glance.push(t("{n} results at {cpr} each.", { n: fmtCount(cur.conversions), cpr: money(safeDiv(cur.spend, cur.conversions), org.currency) }));
  }
  const synced = lastRun?.finishedAt ? t("Last synced {when}.", { when: dateTime(lastRun.finishedAt, org.timezone, lang) }) : t("Not synced yet.");

  return (
    <main className="page">
      <div className="page-head">
        {cur ? (
          <div className="titles glance">
            <h1 className="num">{t("{spend} spent", { spend: money(cur.spend, org.currency) })}</h1>
            <p><strong>{t(range.label)}.</strong> {glance.join(" ")} <span className="subtle">{synced}</span></p>
          </div>
        ) : (
          <div className="titles">
            <h1>{t("Let’s set up {org}", { org: org.name })}</h1>
            <p className="muted">{t("Three steps, then the dashboard refreshes itself every day.")}</p>
          </div>
        )}
        {hasData && (
          <div className="row">
            <Link href="/war" className="btn secondary" target="_blank">{t("War room")}</Link>
            <Link href="/tv" className="btn secondary" target="_blank">{t("Office TV")}</Link>
            <NotesButton notes={chartNotes} clients={clientList} today={todayISO(org.timezone)} />
            <CustomizeButton session={session} view={view} workspaceLayout={org.layout} design={design} />
          </div>
        )}
      </div>

      {!hasData ? (
        <Onboarding t={t} steps={[
          { done: conns.length > 0, title: t("Connect an ad platform"), body: t("Sign in with Meta, Google, TikTok, Snapchat or Amazon. Every ad account you manage is found automatically."), href: "/app/connections", cta: t("Connect") },
          { done: manualCount > 0, title: t("Add other spend by hand (optional)"), body: t("Influencers, LinkedIn, offline media or CRM sales — type them in or upload a CSV."), href: "/app/manual", cta: t("Add data") },
          { done: loginCount > 0, title: t("Invite your clients"), body: t("Give each client a login that shows only their own numbers."), href: "/app/team", cta: t("Invite") },
        ]} />
      ) : (
        <>
          <FilterBar range={range} presets={RANGE_PRESETS} clients={clientList} sources={SOURCE_ORDER.filter((s) => srcs.some((x) => x.s === s))} />
          <DataHealthBanner health={health} isClient={false} canSync timeZone={org.timezone} locale={dateLocale(lang)} t={t} />
          <Report range={range} filter={filter} currency={org.currency} mode="agency" view={view} timeZone={org.timezone} isClient={false} detailsHref={`/app/details${keepQuery(sp)}`} syncedAt={org.lastSyncedAt} incomplete={health.level !== "ok"} />
        </>
      )}
    </main>
  );
}

function Onboarding({ steps, t }: { steps: { done: boolean; title: string; body: string; href: string; cta: string }[]; t: T }) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{t("Get set up")}</h2>
          <div className="sub">{t("Each step takes a minute or two.")}</div>
        </div>
      </div>
      <div className="card-body checklist">
        {steps.map((s, i) => (
          <div key={s.title} className={`check-item${s.done ? " done" : ""}`}>
            <span className="dot">{s.done ? "✓" : i + 1}</span>
            <div className="body">
              <strong className="what">{s.title}</strong>
              <span className="muted">{s.body}</span>
            </div>
            {!s.done && (
              <Link href={s.href} className={`btn ${i === 0 ? "" : "secondary"} sm`}>
                {s.cta}
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
