import { count, money, pct, ratio } from "@/lib/format";
import type { T } from "@/lib/i18n";
import { costPerKeptOrder, kept, lossRate, overclaim, platformRoas, storeRoas, trueRoas, type Truth } from "@/lib/truth";

// Claimed by the ad platforms → sold in the store → kept after cancellations
// and returns, as three bars on one scale, with the ROAS each one implies.
export function TruthCard({ truth, currency, t, unsettled, title }: { truth: Truth; currency: string; t: T; unsettled: boolean; title?: string }) {
  const k = kept(truth);
  const top = Math.max(truth.claimed, truth.revenue, k, 1);
  const over = overclaim(truth);
  const bars = [
    { key: "claimed", label: t("Ads say they sold"), value: truth.claimed, roas: platformRoas(truth), color: "var(--meta)" },
    { key: "store", label: t("Store took in"), value: truth.revenue, roas: storeRoas(truth), color: "var(--text-3)" },
    { key: "kept", label: t("Kept after cancellations and returns"), value: k, roas: trueRoas(truth), color: "var(--good)" },
  ];
  const verdict = !(truth.spend > 0)
    ? t("No ad spend in this period, so there's nothing to compare.")
    : !(truth.revenue > 0)
      ? t("The store has no orders in this period yet. Check that it's syncing.")
      : !(truth.claimed > 0)
        ? t("The ad platforms report no sales value, so only the store side is shown. True ROAS is {roas}.", { roas: ratio(trueRoas(truth)) })
        : over > 0.05
          ? truth.claimed > truth.revenue
            ? t("The ads claim {claimed} in sales, more than the store took in from every channel ({store}). Platforms are double-counting or over-attributing.", { claimed: money(truth.claimed, currency, { compact: true }), store: money(truth.revenue, currency, { compact: true }) })
            : t("The ads claim {pct} more sales than the store kept. Judge budgets on true ROAS ({true}), not the platforms' {platform}.", { pct: `${Math.round(over * 100)}%`, true: ratio(trueRoas(truth)), platform: ratio(platformRoas(truth)) })
          : t("The store kept at least what the ads claim. Platform ROAS looks trustworthy here.");

  return (
    <section className="card truth">
      <div className="card-head">
        <div>
          <h2>{title ?? t("True ROAS")}</h2>
          <div className="sub">{t("What the ads claim, against what the store actually kept.")}</div>
        </div>
        <div className="truth-big">
          <span className="small muted">{t("True ROAS")}</span>
          <b>{ratio(trueRoas(truth))}</b>
        </div>
      </div>
      <div className="card-body stack">
        <div className="truth-bars">
          {bars.map((b) => (
            <div key={b.key} className="truth-bar">
              <div className="between small">
                <span>{b.label}</span>
                <span className="num"><b>{money(b.value, currency, { compact: true })}</b> · {t("ROAS")} <bdi dir="ltr">{ratio(b.roas)}</bdi></span>
              </div>
              <div className="truth-track" aria-hidden>
                <i style={{ width: `${(Math.max(0, b.value) / top) * 100}%`, background: b.color }} />
              </div>
            </div>
          ))}
        </div>
        <div className="truth-stats small">
          <span>{t("Ad spend")} <b>{money(truth.spend, currency, { compact: true })}</b></span>
          <span>{t("Orders")} <b>{count(truth.orders)}</b></span>
          <span>{t("Cancelled or returned")} <b>{pct(lossRate(truth), 0)}</b></span>
          <span>{t("Cost per kept order")} <b>{money(costPerKeptOrder(truth), currency)}</b></span>
        </div>
        <p style={{ margin: 0 }}>{verdict}</p>
        <p className="small subtle" style={{ margin: 0 }}>
          {t("Store sales include every channel (organic, direct, ads), so store and true ROAS are blended.")}
          {unsettled ? ` ${t("Orders from the last two weeks may still be cancelled or returned, so recent numbers can drop.")}` : ""}
        </p>
      </div>
    </section>
  );
}
