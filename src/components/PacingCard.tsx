import Link from "next/link";
import { money } from "@/lib/format";
import type { T } from "@/lib/i18n";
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

export function PacingCard({ rows, currency, single, look = "bars", t }: { rows: Pacing[]; currency: string; single: boolean; look?: Widgets["pacing"]; t: T }) {
  const spentOf = (r: Pacing) => t("{spent} of {budget}", { spent: money(r.spent, currency, { compact: true }), budget: money(r.budget, currency, { compact: true }) });
  const daysLeft = rows[0]?.daysLeft ?? 0;
  const name = (r: Pacing) => (single ? <b>{spentOf(r)}</b> : <Link href={`/app/clients/${r.slug}`} className="strong">{r.name}</Link>);
  const off = (r: Pacing) => {
    const d = (r.forecast - r.budget) / r.budget;
    return Math.abs(d) <= 0.02 ? t("On track") : t("{change} by month end", { change: `${d > 0 ? "+" : "−"}${Math.round(Math.abs(d) * 100)}%` });
  };
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{t("Budget pacing")}</h2>
          <div className="sub">{t(daysLeft === 1 ? "This month · {n} day left · marker = where spend should be today" : "This month · {n} days left · marker = where spend should be today", { n: daysLeft })}</div>
        </div>
        {!single && (
          <span className="small muted">
            {t("{over} over · {under} under", { over: rows.filter((r) => r.status === "over").length, under: rows.filter((r) => r.status === "under").length })}
          </span>
        )}
      </div>
      {look === "rings" && (
        <div className="pace-rings">
          {rows.map((r) => (
            <div key={r.clientId} className="pace-ring" role="img" aria-label={t("{name}: {pct}% of budget spent, {status}", { name: r.name, pct: Math.round((r.spent / r.budget) * 100), status: t(STATUS[r.status].label).toLowerCase() })}>
              <PaceRing r={r} />
              {name(r)}
              <span className="small muted">{single ? t("{n} days left", { n: daysLeft }) : spentOf(r)}</span>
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
              <span className="small">{t(STATUS[r.status].label)}</span>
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
                {single ? <b>{spentOf(r)}</b> : <Link href={`/app/clients/${r.slug}`} className="strong">{r.name}</Link>}
                <span className={`badge ${st.cls}`}>{t(st.label)}</span>
              </div>
              <div className="pace-bar" role="img" aria-label={t("{pct}% of budget spent; {exp}% expected by today", { pct: Math.round(pct), exp: Math.round(exp) })}>
                <span className={`fill ${st.cls}`} style={{ width: `${pct}%` }} />
                <span className="marker" style={{ insetInlineStart: `${exp}%` }} />
              </div>
              <div className="between small muted" style={{ flexWrap: "nowrap" }}>
                <span>{single ? t("{pct}% spent", { pct: Math.round(pct) }) : spentOf(r)}</span>
                <span>
                  {t("Forecast {amount}", { amount: money(r.forecast, currency, { compact: true }) })}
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
