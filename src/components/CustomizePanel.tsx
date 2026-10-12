"use client";

import { useActionState, useState } from "react";
import type { Result } from "@/app/app/actions";
import { CHART_MODES, DEFAULT_LAYOUT, METRICS, SECTIONS, type Layout, type SectionKey } from "@/lib/layout";

const RANGE_LABELS: Record<Layout["range"], string> = {
  "7d": "Last 7 days",
  "14d": "Last 14 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  mtd: "This month",
  lastmonth: "Last month",
};

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

// Arrange the dashboard: section order and visibility (team vs client logins),
// the four headline metrics, and the default range and chart.
export function CustomizePanel({ initial, action }: { initial: Layout; action: (prev: Result | null, fd: FormData) => Promise<Result> }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [layout, setLayout] = useState<Layout>(initial);
  const label = (k: SectionKey) => SECTIONS.find((s) => s.key === k)!;

  const move = (i: number, d: -1 | 1) => {
    const order = [...layout.order];
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    setLayout({ ...layout, order });
  };
  const toggle = (who: "team" | "clients", k: SectionKey, on: boolean) => {
    const set = new Set(layout[who]);
    on ? set.add(k) : set.delete(k);
    setLayout({ ...layout, [who]: [...set] });
  };
  const setHeadline = (i: number, k: string) => {
    const h = [...layout.headline];
    const other = h.indexOf(k as Layout["headline"][number]);
    if (other >= 0) h[other] = h[i]; // swap instead of duplicating
    h[i] = k as Layout["headline"][number];
    setLayout({ ...layout, headline: h });
  };

  return (
    <form action={formAction} className="stack" style={{ gap: 20 }}>
      <input type="hidden" name="layout" value={JSON.stringify(layout)} />

      <div className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h3>Sections</h3>
          <span className="small subtle">
            <span style={{ display: "inline-block", width: 52, textAlign: "center" }}>Team</span>
            <span style={{ display: "inline-block", width: 52, textAlign: "center" }}>Clients</span>
          </span>
        </div>
        <ol className="section-list">
          {layout.order.map((k, i) => {
            const s = label(k);
            return (
              <li key={k}>
                <span className="mover">
                  <button type="button" className="icon-btn" aria-label={`Move ${s.label} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="icon-btn" aria-label={`Move ${s.label} down`} disabled={i === layout.order.length - 1} onClick={() => move(i, 1)}>↓</button>
                </span>
                <span className="what">
                  <b>{s.label}</b>
                  <span className="small subtle">{s.hint}</span>
                </span>
                <span className="toggles">
                  <Switch checked={layout.team.includes(k)} onChange={(v) => toggle("team", k, v)} label={`Show ${s.label} to the team`} />
                  <Switch checked={layout.clients.includes(k)} onChange={(v) => toggle("clients", k, v)} label={`Show ${s.label} to client logins`} />
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <h3>Headline numbers</h3>
        <div className="row">
          {layout.headline.map((m, i) => (
            <label key={i} className="field" style={{ flex: "1 1 120px" }}>
              Card {i + 1}
              <select value={m} onChange={(e) => setHeadline(i, e.target.value)}>
                {METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="row">
        <label className="field" style={{ flex: "1 1 180px" }}>
          Opens on
          <select value={layout.range} onChange={(e) => setLayout({ ...layout, range: e.target.value as Layout["range"] })}>
            {Object.entries(RANGE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="field" style={{ flex: "1 1 180px" }}>
          Chart starts on
          <select value={layout.chart} onChange={(e) => setLayout({ ...layout, chart: e.target.value as Layout["chart"] })}>
            {CHART_MODES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </label>
      </div>

      {state && <div className={`notice ${state.ok ? "ok" : "err"}`} role="status">{state.message}</div>}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button type="button" className="btn ghost" onClick={() => setLayout(DEFAULT_LAYOUT)}>Reset to default</button>
        <button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save layout"}</button>
      </div>
    </form>
  );
}
