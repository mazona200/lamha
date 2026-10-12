import type { Insight } from "@/lib/insights";

const ICON: Record<Insight["tone"], string> = { good: "↓", bad: "!", info: "i" };

export function Insights({ items }: { items: Insight[] }) {
  if (!items.length) return null;
  return (
    <section className="insights" aria-label="Highlights">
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

export function Funnel({ impressions, clicks, results }: { impressions: number; clicks: number; results: number }) {
  const fmt = (n: number) => (n >= 100_000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n) : Math.round(n).toLocaleString("en-US"));
  const rate = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(2)}%` : "–");
  const steps = [
    { label: "Impressions", value: impressions },
    { label: "Clicks", value: clicks, rate: rate(clicks, impressions), rateLabel: "CTR" },
    { label: "Results", value: results, rate: rate(results, clicks), rateLabel: "Conversion" },
  ];
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Funnel</h2>
          <div className="sub">How impressions turn into results</div>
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
