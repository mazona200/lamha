import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { FilterBar } from "@/components/FilterBar";
import { getOrg, requireAdmin } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { money, pct, safeDiv } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { byClient, parseRange, RANGE_PRESETS } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Profit") };
}

// What the agency earns per client: monthly retainer (prorated to the selected
// dates) plus a percentage of ad spend.
export default async function Profit({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const t = await getT();
  const range = parseRange(await searchParams, org.timezone);
  const [rows, all] = await Promise.all([
    byClient(range, { orgId: org.id }),
    getDb().select().from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
  ]);
  const months = range.days / 30.44;
  const spendBy = new Map(rows.map((r) => [r.clientId, r]));

  const table = all.map((c) => {
    const r = spendBy.get(c.id);
    const spend = r?.spend ?? 0;
    const retainer = (c.monthlyFee ?? 0) * months;
    const pctFee = ((c.feePercent ?? 0) / 100) * spend;
    const revenue = retainer + pctFee;
    return {
      id: c.id,
      name: c.name,
      href: `/app/clients/${c.slug}`,
      sub: c.monthlyFee == null && c.feePercent == null ? t("Fees not set") : [c.monthlyFee ? t("{amount}/mo", { amount: money(c.monthlyFee, org.currency) }) : null, c.feePercent ? t("{pct}% of spend", { pct: c.feePercent }) : null].filter(Boolean).join(" + "),
      spend,
      retainer,
      pctFee,
      revenue,
      takeRate: safeDiv(revenue, spend),
      results: r?.conversions ?? 0,
      perResult: safeDiv(revenue, r?.conversions ?? 0),
      hasFees: c.monthlyFee != null || c.feePercent != null,
    };
  });
  const totalRevenue = table.reduce((a, r) => a + r.revenue, 0);
  const totalSpend = table.reduce((a, r) => a + r.spend, 0);
  const missing = table.filter((r) => !r.hasFees).length;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Agency")}</span>
          <h1>{t("Profit")}</h1>
          <p className="muted small">{t("Your fee income per client for {range} — retainers prorated to the dates, plus % of ad spend.", { range: t(range.label).toLowerCase() })}</p>
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={[]} showClients={false} />

      <section className="kpis kpis-4">
        <div className="kpi primary">
          <span className="label">{t("Agency revenue")}</span>
          <div className="value num">{money(totalRevenue, org.currency, { compact: true })}</div>
          <span className="prev">{t("from {n} clients", { n: table.filter((r) => r.revenue > 0).length })}</span>
        </div>
        <div className="kpi">
          <span className="label">{t("Media managed")}</span>
          <div className="value num">{money(totalSpend, org.currency, { compact: true })}</div>
          <span className="prev">{t("ad spend in the period")}</span>
        </div>
        <div className="kpi">
          <span className="label">{t("Average take rate")}</span>
          <div className="value num">{pct(safeDiv(totalRevenue, totalSpend), 1)}</div>
          <span className="prev">{t("revenue ÷ ad spend")}</span>
        </div>
        <div className="kpi">
          <span className="label">{t("Clients without fees")}</span>
          <div className="value num">{missing}</div>
          <span className="prev">{missing ? t("set them on each client page") : t("all set")}</span>
        </div>
      </section>

      {missing > 0 && (
        <div className="notice warn">
          {(() => {
            const [before, after = ""] = t(
              missing === 1
                ? "{n} client has no fees set, so they show zero revenue. Open a client → {settings} to add a retainer or % of spend."
                : "{n} clients have no fees set, so they show zero revenue. Open a client → {settings} to add a retainer or % of spend.",
              { n: missing },
            ).split("{settings}");
            return <>{before}<b>{t("Client settings")}</b>{after}</>;
          })()}
        </div>
      )}

      <DataTable
        title={t("Revenue by client")}
        subtitle={t("Sorted by agency revenue")}
        currency={org.currency}
        defaultSort={{ key: "revenue", dir: "desc" }}
        exportName={`profit-${range.from}-${range.to}`}
        cols={[
          { key: "name", label: t("Client"), kind: "text", hrefKey: "href", subKey: "sub" },
          { key: "spend", label: t("Ad spend"), kind: "money" },
          { key: "retainer", label: t("Retainer"), kind: "money", blankZero: true },
          { key: "pctFee", label: t("% fee"), kind: "money", blankZero: true },
          { key: "revenue", label: t("Agency revenue"), kind: "money" },
          { key: "takeRate", label: t("Take rate"), kind: "pct" },
          { key: "perResult", label: t("Revenue / result"), kind: "money" },
        ]}
        rows={table}
        footer={{ name: t("Total"), spend: totalSpend, revenue: totalRevenue, takeRate: safeDiv(totalRevenue, totalSpend) }}
      />
      <p className="small subtle">
        {(() => {
          const [before, after = ""] = t("Retainers are prorated by days (a month ≈ 30.4 days). Hours and costs per client are coming next — {link}.").split("{link}");
          return <>{before}<Link href="/app/team#clients">{t("manage clients")}</Link>{after}</>;
        })()}
      </p>
    </main>
  );
}
