import Link from "next/link";
import type { T } from "@/lib/i18n";
import { PLANS, type PlanKey } from "@/lib/plans";

const limit = (n: number | null, t: T, one: string, many: string) => (n == null ? t("Unlimited {what}", { what: t(many) }) : n === 1 ? t(one) : `${n} ${t(many)}`);

// Full package cards for the landing page; each starts sign-up with that package.
export function PlanCards({ t }: { t: T }) {
  return (
    <div className="plans">
      {PLANS.map((p) => (
        <div key={p.key} className={`card plan ${p.popular ? "popular" : ""}`}>
          {p.popular && <span className="badge accent plan-flag">{t("Most popular")}</span>}
          <div>
            <h3>{t(p.name)}</h3>
            <p className="small muted" style={{ margin: "4px 0 0" }}>{t(p.tagline)}</p>
          </div>
          <div className="plan-price">
            <b>{t("Free")}</b>
            <span className="small muted">{t("during beta, then ${price}/month", { price: p.priceUsd })}</span>
          </div>
          <div className="small plan-limits">
            <span>{limit(p.clients, t, "1 client", "clients")}</span>
            <span>{limit(p.seats, t, "1 team member", "team members")}</span>
            <span>{t("Client logins free")}</span>
          </div>
          <ul className="plan-features">
            {p.features.map((f) => <li key={f}>{t(f)}</li>)}
          </ul>
          <Link href={`/signup?plan=${p.key}`} className={`btn block ${p.popular ? "" : "secondary"}`}>{t("Start with {plan}", { plan: t(p.name) })}</Link>
        </div>
      ))}
    </div>
  );
}

// Compact radio list for forms (sign-up, Settings).
export function PlanPicker({ t, value, name = "plan" }: { t: T; value: PlanKey; name?: string }) {
  return (
    <fieldset className="plan-picker">
      <legend className="small">{t("Package")}</legend>
      {PLANS.map((p) => (
        <label key={p.key} className="plan-option">
          <input type="radio" name={name} value={p.key} defaultChecked={p.key === value} required />
          <span className="plan-option-body">
            <b>{t(p.name)}</b>
            <span className="small muted">
              {limit(p.clients, t, "1 client", "clients")} · {limit(p.seats, t, "1 team member", "team members")}
            </span>
          </span>
          <span className="small plan-option-price">
            <s className="subtle">${p.priceUsd}</s> {t("Free in beta")}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
