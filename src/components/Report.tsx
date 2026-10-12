import Link from "next/link";
import { REPORT_CURRENCY, addDays } from "@/lib/config";
import { PLATFORMS, type Platform } from "@/lib/db";
import { count, money, pct, ratio, safeDiv } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/platforms";
import { byClient, byPlatform, campaigns, dailyByPlatform, totals, type Filter, type Range } from "@/lib/queries";
import { Kpis } from "./Kpis";
import { SpendChart } from "./SpendChart";

export const PLATFORM_COLOR: Record<Platform, string> = {
  meta: "var(--meta)",
  google: "var(--google)",
  tiktok: "var(--tiktok)",
  snapchat: "var(--snapchat)",
};

export function PlatformChip({ p }: { p: Platform }) {
  return (
    <span className="chip">
      <i style={{ background: PLATFORM_COLOR[p] }} />
      {PLATFORM_LABELS[p]}
    </span>
  );
}

function allDays(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export async function Report({ range, filter, showClients }: { range: Range; filter: Filter; showClients: boolean }) {
  const [cur, prev, daily, platforms, camps, clientRows] = await Promise.all([
    totals(range.from, range.to, filter),
    totals(range.prevFrom, range.prevTo, filter),
    dailyByPlatform(range.from, range.to, filter),
    byPlatform(range.from, range.to, filter),
    campaigns(range.from, range.to, filter, showClients ? 25 : 100),
    showClients ? byClient(range) : Promise.resolve([]),
  ]);

  const days = allDays(range.from, range.to);
  const idx = new Map(days.map((d, i) => [d, i]));
  // Fixed platform order so a platform keeps its colour whatever is filtered.
  const present = PLATFORMS.filter((p) => daily.some((r) => r.platform === p));
  const series = present.map((p) => {
    const values = new Array(days.length).fill(0);
    for (const r of daily) if (r.platform === p) values[idx.get(r.date) ?? -1] = r.spend;
    return { key: p, label: PLATFORM_LABELS[p], color: PLATFORM_COLOR[p], values };
  });

  if (!cur.spend && !cur.impressions) {
    return (
      <div className="card empty">
        <h2>No ad data for {range.label.toLowerCase()}</h2>
        <p>Pick a different date range, or check the Connections page if you expected data here.</p>
      </div>
    );
  }

  return (
    <>
      <Kpis cur={cur} prev={prev} />

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Daily spend by platform</h2>
            <span className="muted small">{REPORT_CURRENCY}</span>
          </div>
          <SpendChart days={days} series={series} unit={REPORT_CURRENCY} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>By platform</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th className="r">Spend</th>
                  <th className="r">Results</th>
                  <th className="r">Cost / result</th>
                </tr>
              </thead>
              <tbody>
                {platforms.map((p) => (
                  <tr key={p.platform}>
                    <td><PlatformChip p={p.platform} /></td>
                    <td className="r">{money(p.spend)}</td>
                    <td className="r">{count(p.conversions)}</td>
                    <td className="r">{money(safeDiv(p.spend, p.conversions))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {showClients && (
        <section className="card">
          <div className="card-head">
            <h2>Clients</h2>
            <span className="muted small">{clientRows.length} with spend in this period</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Platforms</th>
                  <th className="r">Spend</th>
                  <th className="r">Share</th>
                  <th className="r">vs prev.</th>
                  <th className="r">Results</th>
                  <th className="r">Cost / result</th>
                  <th className="r">CTR</th>
                  <th className="r">ROAS</th>
                </tr>
              </thead>
              <tbody>
                {clientRows.map((c) => {
                  const d = c.prevSpend ? (c.spend - c.prevSpend) / c.prevSpend : null;
                  return (
                    <tr key={c.clientId ?? "none"}>
                      <td>
                        {c.slug ? (
                          <Link href={`/clients/${c.slug}?range=${range.key}${range.key === "custom" ? `&from=${range.from}&to=${range.to}` : ""}`}>{c.name}</Link>
                        ) : (
                          <Link href="/admin/clients" className="muted">{c.name}</Link>
                        )}
                      </td>
                      <td>
                        <span className="chips">
                          {PLATFORMS.filter((p) => c.platforms.includes(p)).map((p) => (
                            <PlatformChip key={p} p={p} />
                          ))}
                        </span>
                      </td>
                      <td className="r">{money(c.spend)}</td>
                      <td className="r">
                        <span className="share">
                          {pct(safeDiv(c.spend, cur.spend), 0)}
                          <span className="bar" aria-hidden><span style={{ width: `${Math.round(safeDiv(c.spend, cur.spend) * 100) || 0}%` }} /></span>
                        </span>
                      </td>
                      <td className="r">{d == null ? "–" : `${d > 0 ? "+" : ""}${(d * 100).toFixed(0)}%`}</td>
                      <td className="r">{count(c.conversions)}</td>
                      <td className="r">{money(safeDiv(c.spend, c.conversions))}</td>
                      <td className="r">{pct(safeDiv(c.clicks, c.impressions))}</td>
                      <td className="r">{ratio(safeDiv(c.revenue, c.spend))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>{showClients ? "Top campaigns" : "Campaigns"}</h2>
          <span className="muted small">by spend</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Platform</th>
                <th>Ad account</th>
                <th className="r">Spend</th>
                <th className="r">Impr.</th>
                <th className="r">Clicks</th>
                <th className="r">CTR</th>
                <th className="r">Results</th>
                <th className="r">Cost / result</th>
                <th className="r">ROAS</th>
              </tr>
            </thead>
            <tbody>
              {camps.map((c) => (
                <tr key={`${c.accountId}:${c.campaignId}`}>
                  <td title={c.campaignName} style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis" }}>{c.campaignName}</td>
                  <td><PlatformChip p={c.platform} /></td>
                  <td className="muted">{c.accountName}</td>
                  <td className="r">{money(c.spend)}</td>
                  <td className="r">{count(c.impressions)}</td>
                  <td className="r">{count(c.clicks)}</td>
                  <td className="r">{pct(safeDiv(c.clicks, c.impressions))}</td>
                  <td className="r">{count(c.conversions)}</td>
                  <td className="r">{money(safeDiv(c.spend, c.conversions))}</td>
                  <td className="r">{ratio(safeDiv(c.revenue, c.spend))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
