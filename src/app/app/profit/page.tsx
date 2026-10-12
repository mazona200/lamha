import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { FilterBar } from "@/components/FilterBar";
import { getOrg, requireAdmin } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { money, pct, safeDiv } from "@/lib/format";
import { byClient, parseRange, RANGE_PRESETS } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profit" };

// What the agency earns per client: monthly retainer (prorated to the selected
// dates) plus a percentage of ad spend.
export default async function Profit({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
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
      sub: c.monthlyFee == null && c.feePercent == null ? "Fees not set" : [c.monthlyFee ? `${money(c.monthlyFee, org.currency)}/mo` : null, c.feePercent ? `${c.feePercent}% of spend` : null].filter(Boolean).join(" + "),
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
          <span className="eyebrow-line">Agency</span>
          <h1>Profit</h1>
          <p className="muted small">Your fee income per client for {range.label.toLowerCase()} — retainers prorated to the dates, plus % of ad spend.</p>
        </div>
      </div>
      <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={[]} showClients={false} />

      <section className="kpis kpis-4">
        <div className="kpi primary">
          <span className="label">Agency revenue</span>
          <div className="value num">{money(totalRevenue, org.currency, { compact: true })}</div>
          <span className="prev">from {table.filter((r) => r.revenue > 0).length} clients</span>
        </div>
        <div className="kpi">
          <span className="label">Media managed</span>
          <div className="value num">{money(totalSpend, org.currency, { compact: true })}</div>
          <span className="prev">ad spend in the period</span>
        </div>
        <div className="kpi">
          <span className="label">Average take rate</span>
          <div className="value num">{pct(safeDiv(totalRevenue, totalSpend), 1)}</div>
          <span className="prev">revenue ÷ ad spend</span>
        </div>
        <div className="kpi">
          <span className="label">Clients without fees</span>
          <div className="value num">{missing}</div>
          <span className="prev">{missing ? "set them on each client page" : "all set"}</span>
        </div>
      </section>

      {missing > 0 && (
        <div className="notice warn">
          {missing} client{missing === 1 ? " has" : "s have"} no fees set, so they show zero revenue. Open a client → <b>Client settings</b> to add a retainer or % of spend.
        </div>
      )}

      <DataTable
        title="Revenue by client"
        subtitle="Sorted by agency revenue"
        currency={org.currency}
        defaultSort={{ key: "revenue", dir: "desc" }}
        exportName={`profit-${range.from}-${range.to}`}
        cols={[
          { key: "name", label: "Client", kind: "text", hrefKey: "href", subKey: "sub" },
          { key: "spend", label: "Ad spend", kind: "money" },
          { key: "retainer", label: "Retainer", kind: "money", blankZero: true },
          { key: "pctFee", label: "% fee", kind: "money", blankZero: true },
          { key: "revenue", label: "Agency revenue", kind: "money" },
          { key: "takeRate", label: "Take rate", kind: "pct" },
          { key: "perResult", label: "Revenue / result", kind: "money" },
        ]}
        rows={table}
        footer={{ name: "Total", spend: totalSpend, revenue: totalRevenue, takeRate: safeDiv(totalRevenue, totalSpend) }}
      />
      <p className="small subtle">
        Retainers are prorated by days (a month ≈ 30.4 days). Hours and costs per client are coming next — <Link href="/app/team#clients">manage clients</Link>.
      </p>
    </main>
  );
}
