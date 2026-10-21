import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { DeliveryHalo } from "@/components/DeliveryHalo";
import { FilterBar } from "@/components/FilterBar";
import { getOrg, requireAdmin } from "@/lib/auth";
import { adAccounts, clients, getDb, MARKETPLACES } from "@/lib/db";
import { deliveryData, haloOf, type DeliveryTotals } from "@/lib/delivery";
import { change, count, money, ratio, safeDiv, shortDate } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n";
import { MARKET_LABEL } from "@/lib/marketplace";
import { parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";
import { SOURCE_COLOR, SOURCE_LABEL, SourceIcon } from "@/lib/sources";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Delivery") };
}

const cpo = (m: DeliveryTotals) => safeDiv(m.spend, m.orders);
const roas = (m: DeliveryTotals) => safeDiv(m.revenue, m.spend);
const aov = (m: DeliveryTotals) => safeDiv(m.revenue, m.orders);

function Delta({ cur, prev, lowerIsBetter, neutral, t }: { cur: number; prev: number; lowerIsBetter?: boolean; neutral?: boolean; t: T }) {
  const d = change(cur, prev);
  if (d == null) return null;
  const tone = neutral || Math.abs(d) < 0.005 ? "" : (lowerIsBetter ? d < 0 : d > 0) ? "good" : "bad";
  return (
    <span className={`delta ${tone}`} title={t("Change vs previous period")}>
      {d > 0 ? "↑" : d < 0 ? "↓" : ""}
      {Math.abs(d * 100).toFixed(1)}%
    </span>
  );
}

// Delivery-app advertising on one screen: Talabat, HungerStation and Noon
// Minutes side by side, plus whether ads elsewhere push their orders.
export default async function Delivery({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireAdmin();
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const sp = await searchParams;
  const db = getDb();
  const range = parseRange(sp, org.timezone, "30d", lang);
  const filter = parseFilter(sp, org.id);
  const [clientList, srcs] = await Promise.all([
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db.selectDistinct({ s: adAccounts.platform }).from(adAccounts).where(eq(adAccounts.orgId, org.id)),
  ]);
  const have = MARKETPLACES.filter((m) => srcs.some((x) => x.s === m));
  const cur = org.currency;

  if (have.length === 0) {
    return (
      <main className="page">
        <div className="page-head">
          <div className="titles">
            <span className="eyebrow-line">{t("Overview")}</span>
            <h1>{t("Delivery")}</h1>
          </div>
        </div>
        <section className="card">
          <div className="empty">
            <p>{t("No Talabat, HungerStation or Noon Minutes data yet.")}</p>
            <Link className="btn" href="/app/import">{t("Import a report")}</Link>
          </div>
        </section>
      </main>
    );
  }

  const d = await deliveryData(range, filter);
  const halo = haloOf(d.daily.orders, d.otherSpend);
  const strong = halo && Math.abs(halo.r) >= 0.3;
  const labels = d.days.map((x) => shortDate(x, lang));
  const otherNames = d.otherSources.map((s) => SOURCE_LABEL[s]).join(", ");
  const haloLine = !halo
    ? t("Not enough days to look for a link between your other ads and delivery orders yet. It needs about two weeks of delivery data.")
    : strong
      ? halo.upliftPct != null && halo.upliftPct > 0
        ? t("On your highest-spend days on {platforms}, delivery orders were {pct}% higher than on your lowest-spend days{lag} (correlation {r}, {n} days).", {
            platforms: otherNames,
            pct: Math.round(halo.upliftPct * 100),
            lag: halo.lag === 0 ? "" : halo.lag === 1 ? t(", counting the next day") : t(", counting two days later"),
            r: halo.r.toFixed(2),
            n: halo.n,
          })
        : t("Delivery orders tend to move against your ad spend on {platforms} (correlation {r}, {n} days). Worth checking whether those ads are pulling people away from the apps.", { platforms: otherNames, r: halo.r.toFixed(2), n: halo.n })
      : t("No clear link between ad spend on {platforms} and delivery orders in this period (correlation {r}, {n} days).", { platforms: otherNames, r: halo.r.toFixed(2), n: halo.n });

  const kpis: { label: string; value: string; delta: React.ReactNode; prev: string }[] = [
    { label: t("Ad spend"), value: money(d.total.spend, cur, { compact: true }), delta: <Delta cur={d.total.spend} prev={d.prev.spend} neutral t={t} />, prev: money(d.prev.spend, cur, { compact: true }) },
    { label: t("Orders"), value: count(d.total.orders), delta: <Delta cur={d.total.orders} prev={d.prev.orders} t={t} />, prev: count(d.prev.orders) },
    { label: t("Sales"), value: money(d.total.revenue, cur, { compact: true }), delta: <Delta cur={d.total.revenue} prev={d.prev.revenue} t={t} />, prev: money(d.prev.revenue, cur, { compact: true }) },
    { label: t("ROAS"), value: ratio(roas(d.total)), delta: <Delta cur={roas(d.total)} prev={roas(d.prev)} t={t} />, prev: ratio(roas(d.prev)) },
    { label: t("Cost per order"), value: money(cpo(d.total), cur), delta: <Delta cur={cpo(d.total)} prev={cpo(d.prev)} lowerIsBetter t={t} />, prev: money(cpo(d.prev), cur) },
    { label: t("Average order value"), value: money(aov(d.total), cur), delta: <Delta cur={aov(d.total)} prev={aov(d.prev)} t={t} />, prev: money(aov(d.prev), cur) },
  ];
  const top = Math.max(...d.platforms.map((p) => p.cur.spend), 1);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Overview")}</span>
          <h1>{t("Delivery")}</h1>
          <p className="muted small">{t("Talabat, HungerStation and Noon Minutes side by side, and whether your other ads push their orders.")}</p>
        </div>
        <Link className="btn secondary" href="/app/import">{t("Import a report")}</Link>
      </div>

      <FilterBar range={range} presets={RANGE_PRESETS} clients={clientList} sources={have} />

      <div className="kpis">
        {kpis.map((k) => (
          <div key={k.label} className="kpi">
            <div className="top">
              <span className="label">{k.label}</span>
              {k.delta}
            </div>
            <div className="value">{k.value}</div>
            <div className="foot">
              <span className="prev">{t("Previous: {value}", { value: k.prev })}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="platforms">
        {d.platforms.map((p) => (
          <section key={p.source} className="card platform">
            <div className="meta-line">
              <SourceIcon s={p.source} tile size={40} />
              <div style={{ flex: 1 }}>
                <h2>{MARKET_LABEL[p.source]}</h2>
                <div className="small muted">
                  {p.cur.spend > 0 || p.cur.orders > 0 ? t("{orders} orders for {spend}", { orders: count(p.cur.orders), spend: money(p.cur.spend, cur, { compact: true }) }) : t("Nothing in this period")}
                </div>
              </div>
            </div>
            <div
              aria-hidden
              style={{ height: 6, borderRadius: 999, background: "var(--surface-3)", overflow: "hidden" }}
            >
              <div style={{ width: `${(p.cur.spend / top) * 100}%`, height: "100%", background: SOURCE_COLOR[p.source] }} />
            </div>
            <div className="row small" style={{ justifyContent: "space-between" }}>
              <span>{t("ROAS")} <b>{ratio(roas(p.cur))}</b> <Delta cur={roas(p.cur)} prev={roas(p.prev)} t={t} /></span>
              <span>{t("Cost per order")} <b>{money(cpo(p.cur), cur)}</b> <Delta cur={cpo(p.cur)} prev={cpo(p.prev)} lowerIsBetter t={t} /></span>
            </div>
          </section>
        ))}
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>{t("Do your other ads move delivery orders?")}</h2>
            <div className="sub">{t("Daily orders on the delivery apps against ad spend on other platforms.")}</div>
          </div>
        </div>
        <div className="card-body stack">
          {d.otherSources.length === 0 ? (
            <p className="small muted">{t("Connect Meta, TikTok, Google or Snapchat to see how your other ads line up with delivery orders.")}</p>
          ) : (
            <>
              <DeliveryHalo days={d.days} orders={d.daily.orders} spend={d.otherSpend} labels={labels} ordersLabel={t("orders")} spendLabel={cur} summary={haloLine} />
              <div className="row small muted" style={{ gap: 16 }}>
                <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "var(--talabat)", marginInlineEnd: 6 }} />{t("Delivery orders")}</span>
                <span><span style={{ display: "inline-block", width: 14, height: 3, background: "var(--meta)", marginInlineEnd: 6, verticalAlign: "middle" }} />{t("Ad spend on {platforms}", { platforms: otherNames })}</span>
              </div>
              <p style={{ margin: 0 }}>{haloLine}</p>
              <p className="small subtle" style={{ margin: 0 }}>{t("A link in the numbers is a lead, not proof. Other things move orders too, like weather, payday and promotions.")}</p>
            </>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>{t("By client and platform")}</h2>
          </div>
        </div>
        {d.clients.length === 0 ? (
          <div className="empty"><p>{t("Nothing in this period.")}</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("Client")}</th>
                  <th scope="col">{t("Platform")}</th>
                  <th scope="col" className="r">{t("Ad spend")}</th>
                  <th scope="col" className="r">{t("Orders")}</th>
                  <th scope="col" className="r">{t("Sales")}</th>
                  <th scope="col" className="r">{t("ROAS")}</th>
                  <th scope="col" className="r">{t("Cost per order")}</th>
                </tr>
              </thead>
              <tbody>
                {d.clients.map((r) => (
                  <tr key={`${r.clientId}-${r.source}`}>
                    <td>{r.slug ? <Link href={`/app/clients/${r.slug}`}>{r.name}</Link> : t(r.name)}</td>
                    <td><span className="chip"><SourceIcon s={r.source} />{MARKET_LABEL[r.source]}</span></td>
                    <td className="r">{money(r.totals.spend, cur)}</td>
                    <td className="r">{count(r.totals.orders)}</td>
                    <td className="r">{money(r.totals.revenue, cur)}</td>
                    <td className="r">{ratio(roas(r.totals))}</td>
                    <td className="r">{money(cpo(r.totals), cur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>{t("Top campaigns")}</h2>
            <div className="sub">{t("By ad spend")}</div>
          </div>
        </div>
        {d.campaigns.length === 0 ? (
          <div className="empty"><p>{t("Nothing in this period.")}</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("Campaign")}</th>
                  <th scope="col">{t("Platform")}</th>
                  <th scope="col" className="r">{t("Ad spend")}</th>
                  <th scope="col" className="r">{t("Orders")}</th>
                  <th scope="col" className="r">{t("ROAS")}</th>
                  <th scope="col" className="r">{t("Cost per order")}</th>
                </tr>
              </thead>
              <tbody>
                {d.campaigns.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <div className="truncate">{c.campaignName}</div>
                      {c.clientName && <div className="cell-sub truncate">{c.clientName}</div>}
                    </td>
                    <td><span className="chip"><SourceIcon s={c.source} />{MARKET_LABEL[c.source]}</span></td>
                    <td className="r">{money(c.totals.spend, cur)}</td>
                    <td className="r">{count(c.totals.orders)}</td>
                    <td className="r">{ratio(roas(c.totals))}</td>
                    <td className="r">{money(cpo(c.totals), cur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
