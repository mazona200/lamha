import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { canSeeClient, getOrg, requireSession } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { change, count, money, pct, ratio, safeDiv } from "@/lib/format";
import { dateLocale, type Lang } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { RESULT_TYPES } from "@/lib/layout";
import { notesBetween } from "@/lib/pacing";
import { allDays, bySource, campaigns, daily, keepQuery, parseRange, totals, type Metrics } from "@/lib/queries";
import { SOURCE_COLOR, SOURCE_LABEL, SourceIcon } from "@/lib/sources";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Report") };
}

const day = (iso: string, lang: Lang) => new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

// A one-client report laid out for paper: print it or "Save as PDF" from the
// print dialog. Defaults to last month; any ?range= works.
export default async function ClientReport({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const d8 = (iso: string) => day(iso, lang);
  const { slug } = await params;
  const [client] = await getDb().select().from(clients).where(and(eq(clients.orgId, org.id), eq(clients.slug, slug)));
  if (!client || !canSeeClient(session, client.id)) notFound();
  const sp = await searchParams;
  const range = parseRange(sp, org.timezone, "lastmonth", lang);
  const f = { orgId: org.id, clientIds: [client.id] };
  const [cur, prev, days, srcs, camps, notes] = await Promise.all([
    totals(range.from, range.to, f),
    totals(range.prevFrom, range.prevTo, f),
    daily(range.from, range.to, f),
    bySource(range.from, range.to, f),
    campaigns(range.from, range.to, f, 10),
    notesBetween(org.id, range.from, range.to, { clientId: client.id, isClient: true }),
  ]);
  const c = org.currency;
  const resultName = RESULT_TYPES.find((r) => r.key === client.resultType)?.label ?? "Results";
  const cpr = (m: Metrics) => safeDiv(m.spend, m.conversions);
  const kpis: { label: string; v: number; p: number; fmt: (n: number) => string; lowerIsBetter?: boolean }[] = [
    { label: "Ad spend", v: cur.spend, p: prev.spend, fmt: (n) => money(n, c, { compact: true }) },
    { label: resultName === "All conversions" ? "Results" : resultName, v: cur.conversions, p: prev.conversions, fmt: count },
    { label: "Cost per result", v: cpr(cur), p: cpr(prev), fmt: (n) => money(n, c), lowerIsBetter: true },
    ...(cur.revenue > 0 ? [{ label: "ROAS", v: safeDiv(cur.revenue, cur.spend), p: safeDiv(prev.revenue, prev.spend), fmt: ratio }] : []),
    { label: "Impressions", v: cur.impressions, p: prev.impressions, fmt: count },
    { label: "Clicks", v: cur.clicks, p: prev.clicks, fmt: count },
    { label: "CTR", v: safeDiv(cur.clicks, cur.impressions), p: safeDiv(prev.clicks, prev.impressions), fmt: (n) => pct(n) },
  ];

  // Daily spend bars, drawn here so the PDF needs no JavaScript.
  const dates = allDays(range.from, range.to);
  const byDate = new Map(days.map((d) => [d.date, d.spend]));
  const vals = dates.map((d) => byDate.get(d) ?? 0);
  const max = Math.max(1, ...vals);
  const W = 720;
  const H = 150;
  const step = W / Math.max(vals.length, 1);
  const goalCpr = client.targetCpr;

  return (
    <main className="page">
      <div className="page-head no-print">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            <Link href={`/app/clients/${client.slug}${keepQuery(sp)}`}>{client.name}</Link>
            <span>/</span>
          </nav>
          <h1>{t("Report")}</h1>
          <p className="muted small">{t("{range} · use the button, then choose “Save as PDF”.", { range: t(range.label) })}</p>
        </div>
        <div className="row">
          {["lastmonth", "mtd", "30d", "90d"].map((k) => (
            <Link key={k} href={`?range=${k}`} className={`btn ${range.key === k ? "" : "secondary"} sm`}>{t({ lastmonth: "Last month", mtd: "This month", "30d": "30 days", "90d": "90 days" }[k] ?? "")}</Link>
          ))}
          <PrintButton label={t("Download PDF / print")} />
        </div>
      </div>

      <article className="invoice-doc report-doc" aria-label={t("{client} report", { client: client.name })}>
        <header className="inv-head">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {org.logo ? <img src={org.logo} alt={org.name} className="inv-logo" /> : <b className="inv-brand">{org.name}</b>}
            <div className="inv-from">{t("Performance report")}</div>
          </div>
          <div className="inv-meta">
            <div className="inv-title" style={{ letterSpacing: "0.02em" }}>{client.name}</div>
            <div><span>{t("Period")}</span><b>{d8(range.from)} – {d8(range.to)}</b></div>
            <div><span>{t("Compared with")}</span><b>{d8(range.prevFrom)} – {d8(range.prevTo)}</b></div>
          </div>
        </header>

        <section className="rep-kpis">
          {kpis.map((k) => {
            const d = change(k.v, k.p);
            const good = d == null ? null : k.label === "Ad spend" ? null : k.lowerIsBetter ? d < 0 : d > 0;
            return (
              <div key={k.label} className="rep-kpi">
                <span>{t(k.label)}</span>
                <b>{Number.isFinite(k.v) ? k.fmt(k.v) : "–"}</b>
                <small className={good == null ? "" : good ? "up" : "down"}>
                  {d == null ? t("no earlier data") : `${d > 0 ? "▲" : d < 0 ? "▼" : ""} ${t("{n}% vs before", { n: Math.abs(Math.round(d * 100)) })}`}
                </small>
              </div>
            );
          })}
        </section>
        {goalCpr ? (
          <p className="rep-goal">
            {t(
              Number.isFinite(cpr(cur)) && cpr(cur) <= goalCpr * 1.1
                ? "Goal: cost per result of {goal} — ✓ on goal."
                : "Goal: cost per result of {goal} — above goal this period.",
              { goal: money(goalCpr, c) },
            )}
          </p>
        ) : null}

        <h3 className="rep-h">{t("Daily spend")}</h3>
        <svg viewBox={`0 0 ${W} ${H + 2}`} className="rep-chart" role="img" aria-label={t("Daily ad spend")}>
          {vals.map((v, i) => {
            const h = (v / max) * H;
            return <rect key={dates[i]} x={i * step + step * 0.15} y={H - h} width={Math.max(1, step * 0.7)} height={h} rx={Math.min(3, step * 0.3)} fill="#3b5bdb" />;
          })}
          <line x1={0} x2={W} y1={H} y2={H} stroke="#d5d7e0" />
        </svg>
        <div className="rep-axis"><span>{d8(range.from)}</span><span>{t("Peak {amount} a day", { amount: money(max, c, { compact: true }) })}</span><span>{d8(range.to)}</span></div>

        {srcs.length > 0 && (
          <>
            <h3 className="rep-h">{t("By platform")}</h3>
            <table className="inv-lines">
              <thead><tr><th>{t("Platform")}</th><th className="r">{t("Spend")}</th><th className="r">{t("Share")}</th><th className="r">{t("Results")}</th><th className="r">{t("Cost / result")}</th></tr></thead>
              <tbody>
                {srcs.map((s) => (
                  <tr key={s.source}>
                    <td><span className="chip" style={{ color: "#15161c" }}><SourceIcon s={s.source} />{t(SOURCE_LABEL[s.source])}</span></td>
                    <td className="r">{money(s.spend, c, { compact: true })}</td>
                    <td className="r"><span className="rep-share"><i style={{ width: `${Math.round(safeDiv(s.spend, cur.spend) * 100) || 0}%`, background: SOURCE_COLOR[s.source] }} /></span>{Math.round(safeDiv(s.spend, cur.spend) * 100) || 0}%</td>
                    <td className="r">{count(s.conversions)}</td>
                    <td className="r">{Number.isFinite(safeDiv(s.spend, s.conversions)) ? money(safeDiv(s.spend, s.conversions), c) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {camps.length > 0 && (
          <>
            <h3 className="rep-h">{t("Top campaigns")}</h3>
            <table className="inv-lines">
              <thead><tr><th>{t("Campaign")}</th><th className="r">{t("Spend")}</th><th className="r">{t("Results")}</th><th className="r">{t("Cost / result")}</th></tr></thead>
              <tbody>
                {camps.map((x) => (
                  <tr key={`${x.accountId}:${x.campaignId}`}>
                    <td><SourceIcon s={x.source} /> {x.campaignName}</td>
                    <td className="r">{money(x.spend, c, { compact: true })}</td>
                    <td className="r">{count(x.conversions)}</td>
                    <td className="r">{Number.isFinite(safeDiv(x.spend, x.conversions)) ? money(safeDiv(x.spend, x.conversions), c) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {notes.length > 0 && (
          <>
            <h3 className="rep-h">{t("Notes")}</h3>
            <ul className="rep-notes">
              {notes.map((n) => <li key={n.id}><b>{d8(n.date)}:</b> {n.text}</li>)}
            </ul>
          </>
        )}
        <footer className="inv-footer">{t("Prepared by {org} · numbers in {currency}, other currencies converted at daily rates.", { org: org.name, currency: c })}</footer>
      </article>
    </main>
  );
}
