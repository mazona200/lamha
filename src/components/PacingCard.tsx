import Link from "next/link";
import { money } from "@/lib/format";
import type { Widgets } from "@/lib/layout";
import type { Pacing } from "@/lib/pacing";

const STATUS = {
  over: { cls: "bad", label: "Overspending" },
  under: { cls: "warn", label: "Underspending" },
  "on-track": { cls: "ok", label: "On track" },
} as const;

// Month-to-date spend vs monthly budget, with where spend should be today and
// where it will land at the current daily rate.
const TONE = { over: "var(--bad)", under: "var(--warn)", "on-track": "var(--good)" } as const;

// "Rings" style: spent share of budget, with a tick where spend should be today.
function PaceRing({ r }: { r: Pacing }) {
  const R = 30;
  const c = 2 * Math.PI * R;
  const pct = Math.min(1, r.spent / r.budget);
  const exp = Math.min(1, r.expected / r.budget);
  const a = exp * 2 * Math.PI - Math.PI / 2;
  return (
    <svg viewBox="0 0 80 80" width="80" height="80" aria-hidden>
      <circle cx="40" cy="40" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="8" />
      <circle cx="40" cy="40" r={R} fill="none" stroke={TONE[r.status]} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 40 40)" />
      <line x1={40 + (R - 7) * Math.cos(a)} y1={40 + (R - 7) * Math.sin(a)} x2={40 + (R + 7) * Math.cos(a)} y2={40 + (R + 7) * Math.sin(a)} stroke="var(--text)" strokeWidth="2" />
      <text x="40" y="44" textAnchor="middle" className="pace-ring-text">{Math.round((r.spent / r.budget) * 100)}%</text>
    </svg>
  );
}

export function PacingCard({ rows, currency, single, look = "bars" }: { rows: Pacing[]; currency: string; single: boolean; look?: Widgets["pacing"] }) {
  const daysLeft = rows[0]?.daysLeft ?? 0;
  const name = (r: Pacing) => (single ? <b>{money(r.spent, currency, { compact: true })} of {money(r.budget, currency, { compact: true })}</b> : <Link href={`/app/clients/${r.slug}`} className="strong">{r.name}</Link>);
  const off = (r: Pacing) => {
    const d = (r.forecast - r.budget) / r.budget;
    return Math.abs(d) <= 0.02 ? "On track" : `${d > 0 ? "+" : "−"}${Math.round(Math.abs(d) * 100)}% by month end`;
  };
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Budget pacing</h2>
          <div className="sub">This month · {daysLeft} day{daysLeft === 1 ? "" : "s"} left · marker = where spend should be today</div>
        </div>
        {!single && (
          <span className="small muted">
            {rows.filter((r) => r.status === "over").length} over · {rows.filter((r) => r.status === "under").length} under
          </span>
        )}
      </div>
      {look === "rings" && (
        <div className="pace-rings">
          {rows.map((r) => (
            <div key={r.clientId} className="pace-ring" role="img" aria-label={`${r.name}: ${Math.round((r.spent / r.budget) * 100)}% of budget spent, ${STATUS[r.status].label.toLowerCase()}`}>
              <PaceRing r={r} />
              {name(r)}
              <span className="small muted">{single ? `${daysLeft} days left` : `${money(r.spent, currency, { compact: true })} of ${money(r.budget, currency, { compact: true })}`}</span>
              <span className={`small pace-${STATUS[r.status].cls}`}>{off(r)}</span>
            </div>
          ))}
        </div>
      )}
      {look === "heat" && (
        <div className="pace-heat">
          {rows.map((r) => (
            <div key={r.clientId} className={`pace-tile ${STATUS[r.status].cls}`}>
              {name(r)}
              <span className="small">{STATUS[r.status].label}</span>
              <span className="small">{off(r)}</span>
            </div>
          ))}
        </div>
      )}
      {look === "bars" && <div className="pacing">
        {rows.map((r) => {
          const pct = Math.min(100, (r.spent / r.budget) * 100);
          const exp = Math.min(100, (r.expected / r.budget) * 100);
          const st = STATUS[r.status];
          const diff = r.forecast - r.budget;
          return (
            <div key={r.clientId} className="pace-row">
              <div className="between" style={{ flexWrap: "nowrap" }}>
                {single ? <b>{money(r.spent, currency, { compact: true })} of {money(r.budget, currency, { compact: true })}</b> : <Link href={`/app/clients/${r.slug}`} className="strong">{r.name}</Link>}
                <span className={`badge ${st.cls}`}>{st.label}</span>
              </div>
              <div className="pace-bar" role="img" aria-label={`${Math.round(pct)}% of budget spent; ${Math.round(exp)}% expected by today`}>
                <span className={`fill ${st.cls}`} style={{ width: `${pct}%` }} />
                <span className="marker" style={{ left: `${exp}%` }} />
              </div>
              <div className="between small muted" style={{ flexWrap: "nowrap" }}>
                <span>{single ? `${Math.round(pct)}% spent` : `${money(r.spent, currency, { compact: true })} of ${money(r.budget, currency, { compact: true })}`}</span>
                <span>
                  Forecast {money(r.forecast, currency, { compact: true })}
                  {Math.abs(diff) > r.budget * 0.02 ? ` (${diff > 0 ? "+" : "−"}${money(Math.abs(diff), currency, { compact: true })})` : ""}
                </span>
              </div>
            </div>
          );
        })}
      </div>}
    </section>
  );
}
