import type { T } from "@/lib/i18n";
import type { Insight } from "@/lib/insights";
import type { Widgets } from "@/lib/layout";

const ICON: Record<Insight["tone"], string> = { good: "↓", bad: "!", info: "i" };

export function Insights({ items, look = "cards", t }: { items: Insight[]; look?: Widgets["insights"]; t: T }) {
  if (!items.length) return null;
  if (look === "feed") {
    return (
      <section className="card" aria-label={t("Highlights")}>
        <div className="card-head">
          <h2>{t("Highlights")}</h2>
          <span className="small subtle">{t(items.length === 1 ? "{n} change worth knowing" : "{n} changes worth knowing", { n: items.length })}</span>
        </div>
        <ul className="insight-feed">
          {items.map((it, i) => (
            <li key={i} className={it.tone}>
              <span className="insight-icon" aria-hidden>{ICON[it.tone]}</span>
              <div>
                <b>{it.title}</b>
                {it.body && <p>{it.body}</p>}
              </div>
              <span className="insight-label">{it.label}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (look === "chips") {
    // One compact line; tapping a chip opens its detail.
    return (
      <section className="insight-chips" aria-label={t("Highlights")}>
        {items.map((it, i) => (
          <details key={i} className={`insight-chip ${it.tone}`}>
            <summary>
              <span className="insight-icon" aria-hidden>{ICON[it.tone]}</span>
              {it.title}
            </summary>
            {it.body && <p>{it.body}</p>}
          </details>
        ))}
      </section>
    );
  }
  return (
    <section className="insights" aria-label={t("Highlights")}>
      {items.map((it, i) => (
        <article key={i} className={`insight ${it.tone}`}>
          <div className="insight-top">
            <span className="insight-icon" aria-hidden>{ICON[it.tone]}</span>
            <span className="insight-label">{it.label}</span>
          </div>
          <h3>{it.title}</h3>
          {it.body && <p>{it.body}</p>}
        </article>
      ))}
    </section>
  );
}

export function Funnel({ impressions, clicks, results, t }: { impressions: number; clicks: number; results: number; t: T }) {
  const fmt = (n: number) => (n >= 100_000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n) : Math.round(n).toLocaleString("en-US"));
  const rate = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(2)}%` : "–");
  const steps = [
    { label: t("Impressions"), value: impressions },
    { label: t("Clicks"), value: clicks, rate: rate(clicks, impressions), rateLabel: t("CTR") },
    { label: t("Results"), value: results, rate: rate(results, clicks), rateLabel: t("Conversion") },
  ];
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{t("Funnel")}</h2>
          <div className="sub">{t("How impressions turn into results")}</div>
        </div>
      </div>
      <ol className="funnel">
        {steps.map((s) => (
          <li key={s.label}>
            {s.rate && (
              <div className="funnel-rate">
                <span aria-hidden>↓</span> {s.rateLabel} <b className="num">{s.rate}</b>
              </div>
            )}
            <div className="funnel-step">
              <span>{s.label}</span>
              <b className="num">{fmt(s.value)}</b>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
