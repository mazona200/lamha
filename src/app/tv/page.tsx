import { asc, eq } from "drizzle-orm";
import { Spark } from "@/components/Kpis";
import { TvRotator } from "@/components/TvRotator";
import { getOrg, requireAdmin } from "@/lib/auth";
import { brandCss, resolveStyle, styleClasses } from "@/lib/branding";
import { BRAND } from "@/lib/config";
import { clients, getDb } from "@/lib/db";
import { change, count, money, safeDiv } from "@/lib/format";
import { pacing } from "@/lib/pacing";
import { byClient, parseRange, totals } from "@/lib/queries";
import { SOURCE_LABEL, SourceIcon } from "@/lib/sources";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Office TV") };
}

function Delta({ d, invert }: { d: number | null; invert?: boolean }) {
  if (d == null) return null;
  const good = invert ? d < 0 : d > 0;
  return <span className={`tv-delta ${Math.abs(d) < 0.005 ? "" : good ? "good" : "bad"}`}>{d > 0 ? "▲" : "▼"} {Math.abs(d * 100).toFixed(0)}%</span>;
}

// Full-screen, auto-rotating wall display for the agency office.
export default async function Tv() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const t = await getT();
  const range = parseRange({ range: "7d" }, org.timezone);
  const f = { orgId: org.id };
  const [cur, prev, rows, pace, all] = await Promise.all([
    totals(range.from, range.to, f),
    totals(range.prevFrom, range.prevTo, f),
    byClient(range, f),
    pacing(org.id, org.timezone),
    getDb().select({ id: clients.id }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
  ]);
  const paceBy = new Map(pace.map((p) => [p.clientId, p]));
  const style = resolveStyle(org.style);
  const cpr = (m: { spend: number; conversions: number }) => safeDiv(m.spend, m.conversions);

  const slides = [
    <div key="agency" className="tv-slide">
      <div className="tv-eyebrow">{org.name} · {t("last 7 days")}</div>
      <h1 className="tv-title">{t("All clients")}</h1>
      <div className="tv-grid">
        <div className="tv-stat"><span>{t("Ad spend")}</span><b>{money(cur.spend, org.currency, { compact: true })}</b><Delta d={change(cur.spend, prev.spend)} /></div>
        <div className="tv-stat"><span>{t("Results")}</span><b>{count(cur.conversions)}</b><Delta d={change(cur.conversions, prev.conversions)} /></div>
        <div className="tv-stat"><span>{t("Cost per result")}</span><b>{money(cpr(cur), org.currency)}</b><Delta d={change(cpr(cur), cpr(prev))} invert /></div>
        <div className="tv-stat"><span>{t("Active clients")}</span><b>{rows.filter((r) => r.clientId != null).length}<small> / {all.length}</small></b></div>
      </div>
      <div className="tv-list">
        {rows.slice(0, 6).map((r) => (
          <div key={r.clientId ?? "none"} className="tv-row">
            <span>{r.name}</span>
            <Spark values={r.trend} />
            <b>{money(r.spend, org.currency, { compact: true })}</b>
          </div>
        ))}
      </div>
    </div>,
    ...rows
      .filter((r) => r.clientId != null)
      .map((r) => {
        const p = paceBy.get(r.clientId!);
        return (
          <div key={r.clientId} className="tv-slide">
            <div className="tv-eyebrow">{t("Last 7 days")}</div>
            <h1 className="tv-title">{r.name}</h1>
            <div className="tv-grid">
              <div className="tv-stat"><span>{t("Ad spend")}</span><b>{money(r.spend, org.currency, { compact: true })}</b><Delta d={change(r.spend, r.prevSpend)} /></div>
              <div className="tv-stat"><span>{t("Results")}</span><b>{count(r.conversions)}</b><Delta d={change(r.conversions, r.prevConversions)} /></div>
              <div className="tv-stat"><span>{t("Cost per result")}</span><b>{money(cpr(r), org.currency)}</b></div>
              <div className="tv-stat">
                <span>{t(r.revenue > 0 ? "ROAS" : "CTR")}</span>
                <b>{r.revenue > 0 ? `${safeDiv(r.revenue, r.spend).toFixed(2)}×` : `${(safeDiv(r.clicks, r.impressions) * 100).toFixed(2)}%`}</b>
              </div>
            </div>
            <div className="tv-foot">
              <div className="tv-spark"><Spark values={r.trend} className="spark tv" /></div>
              <div className="chips">
                {r.sources.map((src) => (
                  <span key={src} className="chip"><SourceIcon s={src} />{t(SOURCE_LABEL[src])}</span>
                ))}
              </div>
              {p && (
                <div className={`tv-pace ${p.status}`}>
                  {t("Budget: {spent} of {budget}", { spent: money(p.spent, org.currency, { compact: true }), budget: money(p.budget, org.currency, { compact: true }) })} ·{" "}
                  {t(p.status === "on-track" ? "on track" : p.status === "over" ? "overspending" : "underspending")}
                </div>
              )}
            </div>
          </div>
        );
      }),
  ];

  return (
    <div className={`tv backdrop theme-dark ${styleClasses(style)}`}>
      {org.brandColor && <style dangerouslySetInnerHTML={{ __html: brandCss(org.brandColor) }} />}
      <TvRotator logo={org.logo} brand={BRAND.name} workspace={org.name} slides={slides} />
    </div>
  );
}
