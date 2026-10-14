"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

const fmt = (n: number, currency: string, compact = false) =>
  `${currency} ${new Intl.NumberFormat("en-US", compact ? { notation: "compact", maximumFractionDigits: 1 } : { maximumFractionDigits: n < 100 ? 2 : 0 }).format(n)}`;

// "If this client spends X a month, expect about Y results." Uses the curve
// results = now × (X / spend now)^b fitted on the server (lib/planner.ts).
export function BudgetPlanner({
  spend30,
  results30,
  b,
  r2,
  currency,
}: {
  spend30: number;
  results30: number;
  b: number;
  r2: number;
  currency: string;
}) {
  const t = useT();
  const [pct, setPct] = useState(130);
  const budget = (spend30 * pct) / 100;
  const results = results30 * Math.pow(budget / spend30, b);
  const cpr = budget / results;
  const nowCpr = spend30 / results30;
  // Cost of one more result at this budget (the slope of the curve).
  const marginal = budget / (b * results);
  const confidence = r2 >= 0.5 ? "good" : r2 >= 0.25 ? "fair" : "low";

  // The curve from 25% to 250% of today's spend, with "now" and the pick marked.
  const W = 420;
  const H = 150;
  const P = 8;
  const xs = Array.from({ length: 46 }, (_, i) => 0.25 + i * 0.05);
  const maxR = results30 * Math.pow(2.5, b);
  const px = (f: number) => P + ((f - 0.25) / 2.25) * (W - 2 * P);
  const py = (r: number) => H - P - (r / maxR) * (H - 2 * P);
  const d = xs.map((f, i) => `${i ? "L" : "M"}${px(f).toFixed(1)},${py(results30 * Math.pow(f, b)).toFixed(1)}`).join("");

  return (
    <section className="card planner" aria-label={t("Budget planner")}>
      <div className="card-head">
        <div>
          <h2>{t("Budget planner")}</h2>
          <div className="sub">{t("What a different monthly budget would likely bring, based on the last 60 days")}</div>
        </div>
        <span className={`status-pill ${confidence === "good" ? "good" : confidence === "fair" ? "warn" : ""}`} title={t("How closely past days followed the curve")}>
          {t(confidence === "good" ? "Confidence: good" : confidence === "fair" ? "Confidence: fair" : "Confidence: low")}
        </span>
      </div>
      <div className="card-body planner-body">
        <div className="stack" style={{ gap: 14 }}>
          <label className="field">
            <span>
              {t("Monthly budget:")} <b className="num">{fmt(budget, currency)}</b> <span className="hint">{t("({pct}% of the last 30 days)", { pct })}</span>
            </span>
            <input type="range" min={25} max={250} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label={t("Monthly budget as a percent of current spend")} />
          </label>
          <div className="planner-stats">
            <div>
              <span className="label">{t("Expected results")}</span>
              <b className="num">{Math.round(results).toLocaleString("en-US")}</b>
              <span className="small muted">{t("now {value}", { value: Math.round(results30).toLocaleString("en-US") })}</span>
            </div>
            <div>
              <span className="label">{t("Cost per result")}</span>
              <b className="num">{fmt(cpr, currency)}</b>
              <span className="small muted">{t("now {value}", { value: fmt(nowCpr, currency) })}</span>
            </div>
            <div>
              <span className="label">{t("Next result costs")}</span>
              <b className="num">{fmt(marginal, currency)}</b>
              <span className="small muted">{t("the extra spend’s cost each")}</span>
            </div>
          </div>
          <p className="small muted">
            {b > 0.9
              ? t("Results have grown almost in step with spend, so more budget should scale well.")
              : b > 0.6
                ? t("Results grow a bit slower than spend: more budget still pays, at a rising cost per result.")
                : t("Results grow much slower than spend: extra budget gets expensive fast. Consider new audiences or creatives first.")}{" "}
            {t("An estimate, not a promise; seasons, offers and creatives change it.")}
          </p>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="planner-curve" role="img" aria-label={t("Expected results by budget")}>
          <line x1={P} x2={W - P} y1={H - P} y2={H - P} className="planner-axis" />
          <path d={d} fill="none" className="planner-line" strokeWidth={2.2} />
          <line x1={px(1)} x2={px(1)} y1={P} y2={H - P} className="planner-now" />
          <circle cx={px(1)} cy={py(results30)} r={4} className="planner-dot-now" />
          <circle cx={px(pct / 100)} cy={py(results)} r={6} className="planner-dot" />
          <text x={px(1) + 4} y={P + 10} className="planner-label">{t("now")}</text>
        </svg>
      </div>
    </section>
  );
}
