import Link from "next/link";
import { money } from "@/lib/format";
import type { Pacing } from "@/lib/pacing";

const STATUS = {
  over: { cls: "bad", label: "Overspending" },
  under: { cls: "warn", label: "Underspending" },
  "on-track": { cls: "ok", label: "On track" },
} as const;

// Month-to-date spend vs monthly budget, with where spend should be today and
// where it will land at the current daily rate.
export function PacingCard({ rows, currency, single }: { rows: Pacing[]; currency: string; single: boolean }) {
  const daysLeft = rows[0]?.daysLeft ?? 0;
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
      <div className="pacing">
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
      </div>
    </section>
  );
}
