import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import type { Source } from "@/lib/db/schema";
import { clients, getDb } from "@/lib/db";
import { addDays, todayISO } from "@/lib/config";
import { needsAttention, type Attention } from "@/lib/attention";
import { teamOf } from "@/lib/alerts";
import { plannerModel } from "@/lib/planner";
import { BudgetPlanner } from "./BudgetPlanner";
import { AttentionList, ClientCards, TodayTile } from "./Overview";
import { change, money, safeDiv } from "@/lib/format";
import { allDays, byClient, bySource, campaigns, daily, dailyBySource, EMPTY_METRICS, totals, type Filter, type Metrics, type Range } from "@/lib/queries";
import { SOURCE_COLOR, SOURCE_LABEL, SOURCE_ORDER, SourceIcon } from "@/lib/sources";
import { DataTable, type Col } from "./DataTable";
import { buildInsights } from "@/lib/insights";
import { Funnel, Insights } from "./Insights";
import { MetricExplorer } from "./MetricExplorer";
import { Kpis } from "./Kpis";
import { PerformanceChart } from "./PerformanceChart";
import { SECTIONS, sectionPage, type ReportPage, type SectionKey, type View } from "@/lib/layout";
import { eventsBetween } from "@/lib/events";
import { notesBetween, pacing } from "@/lib/pacing";
import { PacingCard } from "./PacingCard";
import { dateLocale } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";

const derive = (m: Metrics) => ({
  cpr: safeDiv(m.spend, m.conversions),
  ctr: safeDiv(m.clicks, m.impressions),
  cpc: safeDiv(m.spend, m.clicks),
  cpm: safeDiv(m.spend, m.impressions) * 1000,
  roas: safeDiv(m.revenue, m.spend),
});

// Daily metric rows aligned to every day in [from, to] (missing days = zero).
function alignDaily(from: string, to: string, rows: (Metrics & { date: string })[]) {
  const map = new Map(rows.map((r) => [r.date, r]));
  return allDays(from, to).map((d) => map.get(d) ?? EMPTY_METRICS);
}

export async function Report({
  range,
  filter,
  currency,
  mode,
  view,
  timeZone,
  isClient,
  page = "overview",
  detailsHref,
  syncedAt = null,
  incomplete = false,
  query = "",
}: {
  range: Range;
  filter: Filter;
  currency: string;
  // "agency": all clients overview. "client": one client's page.
  mode: "agency" | "client";
  // This person's resolved layout (lib/layout.ts resolveView).
  view: View;
  timeZone: string;
  isClient: boolean;
  // The overview keeps the essentials; "details" shows the deeper sections.
  page?: ReportPage;
  // Where the overview's "More details" link goes.
  detailsHref?: string;
  // Last sync, for the "Today so far" tile.
  syncedAt?: Date | null;
  // A sync failed or is overdue: today's numbers may be short.
  incomplete?: boolean;
  // The page's current filters (keepQuery), so the empty state's wider-range link keeps them.
  query?: string;
}) {
  const t = await getT();
  const lang = await getLang();
  const [cur, prev, curDaily, prevDaily, srcDaily, sources, camps, clientRows, clientList, prevSources, prevCamps] = await Promise.all([
    totals(range.from, range.to, filter),
    totals(range.prevFrom, range.prevTo, filter),
    daily(range.from, range.to, filter),
    daily(range.prevFrom, range.prevTo, filter),
    dailyBySource(range.from, range.to, filter),
    bySource(range.from, range.to, filter),
    campaigns(range.from, range.to, filter),
    mode === "agency" ? byClient(range, filter) : Promise.resolve([]),
    getDb().select({ id: clients.id, name: clients.name, targetCpr: clients.targetCpr, targetRoas: clients.targetRoas }).from(clients).where(eq(clients.orgId, filter.orgId)).orderBy(asc(clients.name)),
    bySource(range.prevFrom, range.prevTo, filter),
    campaigns(range.prevFrom, range.prevTo, filter),
  ]);
  const singleClient = filter.clientIds?.length === 1 ? filter.clientIds[0] : undefined;
  const wants = (k: SectionKey) => view.sections.includes(k) && (sectionPage(k) === page || (k === "clients" && page === "details"));
  // Pacing also feeds the attention list, budget highlights and client card statuses.
  const needPace = view.sections.includes("pacing") || wants("insights") || wants("attention") || wants("clients");
  const today = todayISO(timeZone);
  const [paceRows, chartNotes, todayTotals, yesterdayTotals] = await Promise.all([
    needPace ? pacing(filter.orgId, timeZone, filter.clientIds) : Promise.resolve([]),
    notesBetween(filter.orgId, range.from, range.to, { clientId: singleClient, isClient }),
    wants("today") ? totals(today, today, filter) : Promise.resolve(EMPTY_METRICS),
    wants("today") ? totals(addDays(today, -1), addDays(today, -1), filter) : Promise.resolve(EMPTY_METRICS),
  ]);
  const [attention, team]: [Attention[], { id: number; name: string }[] | undefined] = wants("attention")
    ? await Promise.all([
        needsAttention({ orgId: filter.orgId, timeZone, currency, clientIds: filter.clientIds, pace: paceRows, isClient }, t),
        isClient ? Promise.resolve(undefined) : teamOf(filter.orgId),
      ])
    : [[], undefined];
  // The planner needs one client's history, and stays with the team.
  const plan = wants("planner") && singleClient != null && !isClient ? await plannerModel(filter, timeZone, t) : null;
  const goals = new Map(clientList.map((c) => [c.id, { targetCpr: c.targetCpr, targetRoas: c.targetRoas }]));
  // Calendar labels are English keys in lib/events (the analyst reads them too).
  const events = eventsBetween(range.from, range.to).map((e) => ({ ...e, label: t(e.label) }));

  if (!cur.spend && !cur.impressions && !cur.conversions) {
    // Older data often exists (e.g. paused accounts): offer the last 90 days when it has any.
    const wideFrom = addDays(today, -89);
    const wide = range.from > wideFrom ? await totals(wideFrom, today, filter) : EMPTY_METRICS;
    const q = new URLSearchParams(query);
    q.set("range", "90d");
    q.delete("from");
    q.delete("to");
    return (
      <div className="card empty">
        <h2>{t("No data for {range}", { range: t(range.label).toLowerCase() })}</h2>
        {wide.spend || wide.impressions ? (
          <>
            <p>{t("There is data in the last 90 days.")}</p>
            <Link className="btn" href={`?${q}`}>
              {wide.spend ? t("Show last 90 days ({spend})", { spend: money(wide.spend, currency, { compact: true }) }) : t("Show last 90 days")}
            </Link>
          </>
        ) : (
          <p>{t("Try a wider date range or clear the filters. New connections fill in after the first sync.")}</p>
        )}
      </div>
    );
  }

  const days = allDays(range.from, range.to);
  const curDays = alignDaily(range.from, range.to, curDaily);
  const prevDays = alignDaily(range.prevFrom, range.prevTo, prevDaily);
  const idx = new Map(days.map((d, i) => [d, i]));
  const present = SOURCE_ORDER.filter((s) => srcDaily.some((r) => r.source === s));
  const bySourceSeries = present.map((s) => {
    const spend = new Array(days.length).fill(0);
    const conv = new Array(days.length).fill(0);
    for (const r of srcDaily) {
      if (r.source !== s) continue;
      const i = idx.get(r.date);
      if (i == null) continue;
      spend[i] = r.spend;
      conv[i] = r.conversions;
    }
    return { source: s as Source, spend, conversions: conv };
  });
  const totalsOf = (list: Metrics[]) => ({
    spend: list.map((m) => m.spend),
    conversions: list.map((m) => m.conversions),
    revenue: list.map((m) => m.revenue),
    clicks: list.map((m) => m.clicks),
    impressions: list.map((m) => m.impressions),
  });
  const clientName = new Map(clientList.map((c) => [c.id, c.name]));
  const campaignRows = camps.map((c) => ({ ...c, ...derive(c), id: `${c.accountId}:${c.campaignId}`, sub: mode === "agency" ? `${clientName.get(c.clientId ?? -1) ?? t("Unassigned")} · ${c.accountName}` : c.accountName }));
  const hasRevenue = cur.revenue > 0;
  const q = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ range: range.key, ...(range.key === "custom" ? { from: range.from, to: range.to } : {}), ...extra });
    return `?${p}`;
  };

  const metricCols: Col[] = [
    { key: "spend", label: t("Spend"), kind: "money" },
    { key: "conversions", label: t("Results"), kind: "count" },
    { key: "cpr", label: t("Cost / result"), kind: "money" },
    { key: "ctr", label: t("CTR"), kind: "pct" },
    { key: "cpc", label: t("CPC"), kind: "money" },
    ...(hasRevenue ? ([{ key: "revenue", label: t("Revenue"), kind: "money", blankZero: true }, { key: "roas", label: t("ROAS"), kind: "ratio" }] as Col[]) : []),
  ];

  const insightsBase = buildInsights({
    cur,
    prev,
    sources,
    prevSources,
    camps,
    prevCamps,
    clients: mode === "agency" ? clientRows : undefined,
    currency,
  }, t);
  // Budget alerts lead the highlights: they need action this month.
  const paceAlerts = paceRows
    .filter((p) => p.status !== "on-track")
    .slice(0, 2)
    .map((p) => ({
      tone: "bad" as const,
      label: t("Budget"),
      title:
        p.status === "over"
          ? t("{name}: on track to overspend by {amount}", { name: p.name, amount: money(p.forecast - p.budget, currency, { compact: true }) })
          : t("{name}: on track to underspend by {amount}", { name: p.name, amount: money(p.budget - p.forecast, currency, { compact: true }) }),
      body: t("{spent} of {budget} spent, {n} days left this month.", { spent: money(p.spent, currency, { compact: true }), budget: money(p.budget, currency, { compact: true }), n: p.daysLeft }),
    }));
  const season = events.find((e) => e.kind === "season");
  const shortDate = new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short", timeZone: "UTC" });
  const fmtISO = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00Z`));
  const seasonNote = season
    ? [{ tone: "info" as const, label: t("Calendar"), title: t("This period includes {event}", { event: season.label }), body: t("{from} → {to}. Compare with care — demand and costs shift around it.", { from: fmtISO(season.from), to: fmtISO(season.to) }) }]
    : [];
  // The overview shows only the three most important highlights; budget alerts
  // move to "Needs attention" when that is shown.
  const insights = [...(wants("attention") ? [] : paceAlerts), ...insightsBase, ...seasonNote].slice(0, page === "overview" ? 3 : 4);

  const onPage = view.sections.filter((k) => mode === "agency" || k !== "clients");
  // The clients table is on both: short on the overview, every column on Details.
  const visible = onPage.filter((k) => sectionPage(k) === page || (k === "clients" && page === "details"));
  const elsewhere = onPage.filter((k) => sectionPage(k) !== page);
  const show = new Set<SectionKey>(visible);

  const sourcesCard = (
    <section className="card" key="sources">
      <div className="card-head">
        <div>
          <h2>{t("By source")}</h2>
          <div className="sub">{t("Share of spend and efficiency")}</div>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t("Source")}</th>
              <th scope="col" className="r">{t("Spend")}</th>
              <th scope="col" className="r">{t("Share")}</th>
              <th scope="col" className="r">{t("CPR")}</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => (
              <tr key={s.source}>
                <td>
                  <span className="chip">
                    <SourceIcon s={s.source} />
                    {t(SOURCE_LABEL[s.source])}
                  </span>
                </td>
                <td className="r">{money(s.spend, currency, { compact: true })}</td>
                <td className="r">
                  <span className="share">
                    {Math.round(safeDiv(s.spend, cur.spend) * 100) || 0}%
                    <span className="bar" aria-hidden>
                      <span style={{ width: `${Math.round(safeDiv(s.spend, cur.spend) * 100) || 0}%`, background: SOURCE_COLOR[s.source] }} />
                    </span>
                  </span>
                </td>
                <td className="r">{money(safeDiv(s.spend, s.conversions), currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
  const funnelCard = <Funnel key="funnel" impressions={cur.impressions} clicks={cur.clicks} results={cur.conversions} t={t} />;
  const side = [show.has("sources") && sourcesCard, show.has("funnel") && funnelCard].filter(Boolean);

  // Each section renders at its place in the saved order. "By source" and
  // "Funnel" sit beside the chart when it's shown, otherwise side by side.
  const render: Record<SectionKey, () => React.ReactNode> = {
    headline: () => null, // rendered together with "metrics" by <Kpis>
    metrics: () => null,
    insights: () => <Insights key="insights" items={insights} look={view.widgets.insights} t={t} />,
    pacing: () => (paceRows.length ? <PacingCard key="pacing" rows={paceRows} currency={currency} single={mode === "client"} look={view.widgets.pacing} t={t} /> : null),
    chart: () => (
      <div key="chart" className={side.length ? "grid-main" : undefined}>
        <section className="card card-pad">
          <PerformanceChart days={days} bySource={bySourceSeries} cur={totalsOf(curDays)} prev={totalsOf(prevDays)} currency={currency} initialMode={view.chart} look={view.widgets.chart} events={events} notes={chartNotes.map((n) => ({ id: n.id, date: n.date, text: n.text, client: mode === "agency" ? n.client : null }))} />
        </section>
        {side.length > 0 && <div className="side-stack">{side}</div>}
      </div>
    ),
    // Pointless for a one-day range: the cards above already are that day.
    daily: () => {
      if (range.days === 1) return null;
      const today = todayISO(timeZone);
      // Tapping a day narrows the whole dashboard to it, keeping the filters.
      const keep: Record<string, string> = {};
      if (mode === "agency" && filter.clientIds?.length) keep.client = filter.clientIds.join(",");
      if (filter.sources?.length) keep.source = filter.sources.join(",");
      const dayHref = (d: string) => `?${new URLSearchParams({ ...keep, range: "custom", from: d, to: d })}`;
      const active = curDaily.filter((d) => d.spend || d.impressions || d.conversions);
      return (
        <DataTable
          key="daily"
          title={t("Daily breakdown")}
          subtitle={t("{n} of {days} days with activity · tap a day to see just that day", { n: active.length, days: range.days })}
          currency={currency}
          defaultSort={{ key: "date", dir: "desc" }}
          exportName={`daily-${range.from}-${range.to}`}
          searchable={false}
          cols={[
            { key: "date", label: t("Day"), kind: "date", hrefKey: "href", subKey: "sub" },
            ...metricCols,
            { key: "cpm", label: t("CPM"), kind: "money" },
            { key: "impressions", label: t("Impr."), kind: "count" },
            { key: "clicks", label: t("Clicks"), kind: "count" },
          ]}
          rows={active.map((d) => ({
            ...d,
            ...derive(d),
            id: d.date,
            href: dayHref(d.date),
            sub: d.date === today ? t("Today · still running") : undefined,
          }))}
          footer={{ date: t("Total"), ...cur, ...derive(cur) }}
        />
      );
    },
    sources: () => null, // placed with the chart, or at sideAt below
    funnel: () => null,
    planner: () =>
      plan == null ? null : plan.ok ? (
        <BudgetPlanner key="planner" spend30={plan.spend30} results30={plan.results30} b={plan.b} r2={plan.r2} currency={currency} />
      ) : (
        <section key="planner" className="card card-pad">
          <h2>{t("Budget planner")}</h2>
          <p className="small muted" style={{ marginTop: 6 }}>{t("Not enough history to plan yet: {reason}", { reason: plan.reason ?? "" })}</p>
        </section>
      ),
    attention: () => <AttentionList key="attention" items={attention} team={team} t={t} />,
    today: () => <TodayTile key="today" today={todayTotals} yesterday={yesterdayTotals} currency={currency} timeZone={timeZone} syncedAt={syncedAt} incomplete={incomplete} t={t} locale={dateLocale(lang)} />,
    clients: () => page === "overview" && view.widgets.clients === "cards" ? (
      <ClientCards key="clients" rows={clientRows} pace={paceRows} goals={goals} currency={currency} query={q({})} t={t} />
    ) : (
      <DataTable
        key="clients"
        title={t("Clients")}
        subtitle={t("{n} with activity in this period", { n: clientRows.length })}
        currency={currency}
        defaultSort={{ key: "spend", dir: "desc" }}
        exportName={`clients-${range.from}-${range.to}`}
        cols={[
          { key: "name", label: t("Client"), kind: "text", hrefKey: "href" },
          { key: "sources", label: t("Sources"), kind: "sources" },
          ...(page === "details" ? ([{ key: "trend", label: t("Daily spend"), kind: "spark" }] as Col[]) : []),
          { key: "spend", label: t("Spend"), kind: "money" },
          { key: "share", label: t("Share"), kind: "share" },
          { key: "spendChange", label: t("vs prev."), kind: "delta" },
          ...(page === "overview" ? metricCols.filter((c) => ["conversions", "cpr", "roas"].includes(c.key)) : metricCols.slice(1)),
        ]}
        rows={clientRows.map((c) => ({
          ...c,
          ...derive(c),
          id: c.clientId ?? "none",
          href: c.slug ? `/app/clients/${c.slug}${q({})}` : "/app/team",
          share: safeDiv(c.spend, cur.spend),
          spendChange: change(c.spend, c.prevSpend),
        }))}
        footer={{ name: t("Total"), ...cur, ...derive(cur), share: 1, spendChange: change(cur.spend, prev.spend) }}
      />
    ),
    campaigns: () => (
      <DataTable
        key="campaigns"
        comparison
        title={t("Campaigns")}
        subtitle={t(camps.length >= 500 ? "Showing up to {n} campaigns with the highest spend. Narrow the dashboard filters to explore more." : "Select 2–4 campaigns to compare.", { n: 500 })}
        currency={currency}
        defaultSort={{ key: "spend", dir: "desc" }}
        exportName={`campaigns-${range.from}-${range.to}`}
        cols={[
          { key: "campaignName", label: t("Campaign"), kind: "text", subKey: "sub" },
          { key: "source", label: t("Source"), kind: "source" },
          ...metricCols,
          { key: "impressions", label: t("Impr."), kind: "count" },
          { key: "clicks", label: t("Clicks"), kind: "count" },
        ]}
        rows={campaignRows}
      />
    ),
  };

  // Headline + metric strip render once, where the first of the two appears.
  const kpiAt = visible.findIndex((k) => k === "headline" || k === "metrics");
  const sideAt = show.has("chart") ? -1 : visible.findIndex((k) => k === "sources" || k === "funnel");
  return (
    <MetricExplorer key={`${range.from}:${range.to}:${JSON.stringify(filter)}`} cur={cur} prev={prev} sources={sources} campaigns={campaignRows} clients={clientRows.filter((c) => c.slug).map((c) => ({ ...c, id: String(c.clientId), label: c.name, href: `/app/clients/${c.slug}${q(filter.sources?.length ? { source: filter.sources.join(",") } : {})}` }))} currency={currency} from={range.from} to={range.to} campaignLimit={500}>
      {visible.map((k, i) =>
        i === kpiAt ? (
          <Kpis key="kpis" cur={cur} prev={prev} days={curDays} currency={currency} headline={view.headline} look={view.widgets.kpi} goals={singleClient != null ? goals.get(singleClient) : undefined} showHeadline={show.has("headline")} showStrip={show.has("metrics")} t={t} />
        ) : i === sideAt ? (
          <div key="side" className="grid-2" style={{ alignItems: "start" }}>{side}</div>
        ) : (
          render[k]()
        ),
      )}
      {page === "overview" && detailsHref && elsewhere.length > 0 && (
        <Link href={detailsHref} className="card details-link">
          <span>
            <b>{t("More details")}</b>
            <span className="small muted">{elsewhere.map((k) => t(SECTIONS.find((x) => x.key === k)!.label).toLowerCase()).join(" · ")}</span>
          </span>
          <span aria-hidden className="details-arrow">{lang === "ar" ? "←" : "→"}</span>
        </Link>
      )}
      {visible.length === 0 && (
        <div className="card empty">
          <h2>{t("Every section here is hidden")}</h2>
          <p>{t("Use “Customize” to choose what this page shows.")}</p>
        </div>
      )}
    </MetricExplorer>
  );
}
