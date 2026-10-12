"use client";

import { useActionState, useState } from "react";
import type { Result } from "@/app/app/actions";
import { CHART_MODES, DEFAULT_LAYOUT, METRICS, SECTIONS, type Layout, type PersonalLayout, type SectionKey } from "@/lib/layout";

type Action = (prev: Result | null, fd: FormData) => Promise<Result>;

const RANGE_LABELS: Record<Layout["range"], string> = {
  "7d": "Last 7 days",
  "14d": "Last 14 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  mtd: "This month",
  lastmonth: "Last month",
};
const sectionInfo = (k: SectionKey) => SECTIONS.find((s) => s.key === k)!;

function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function move<T>(list: T[], i: number, d: -1 | 1) {
  const out = [...list];
  const j = i + d;
  if (j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

function Movers({ i, n, name, onMove }: { i: number; n: number; name: string; onMove: (d: -1 | 1) => void }) {
  return (
    <span className="mover">
      <button type="button" className="icon-btn" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => onMove(-1)}>↑</button>
      <button type="button" className="icon-btn" aria-label={`Move ${name} down`} disabled={i === n - 1} onClick={() => onMove(1)}>↓</button>
    </span>
  );
}

// Headline-card pickers + default range/chart, shared by both editors.
function Defaults<T extends { headline: Layout["headline"]; range: Layout["range"]; chart: Layout["chart"] }>({ value, onChange }: { value: T; onChange: (v: T) => void }) {
  const setHeadline = (i: number, k: string) => {
    const h = [...value.headline];
    const other = h.indexOf(k as Layout["headline"][number]);
    if (other >= 0) h[other] = h[i]; // swap instead of duplicating
    h[i] = k as Layout["headline"][number];
    onChange({ ...value, headline: h });
  };
  return (
    <>
      <div className="stack" style={{ gap: 8 }}>
        <h3>Headline numbers</h3>
        <div className="row">
          {value.headline.map((m, i) => (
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
          <select value={value.range} onChange={(e) => onChange({ ...value, range: e.target.value as Layout["range"] })}>
            {Object.entries(RANGE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="field" style={{ flex: "1 1 180px" }}>
          Chart starts on
          <select value={value.chart} onChange={(e) => onChange({ ...value, chart: e.target.value as Layout["chart"] })}>
            {CHART_MODES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </label>
      </div>
    </>
  );
}

function MyView({ draft, allowed, personal, isClient, save, reset }: { draft: PersonalLayout; allowed: SectionKey[]; personal: boolean; isClient: boolean; save: Action; reset: Action }) {
  const [state, act, pending] = useActionState(save, null);
  const [resetState, resetAct, resetting] = useActionState(reset, null);
  const [v, setV] = useState<PersonalLayout>(draft);
  const can = new Set(allowed);
  const msg = resetState ?? state;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <p className="small muted">Only you see these changes{isClient ? "" : " — everyone else keeps their own view"}.</p>
      <form action={act} className="stack" style={{ gap: 20 }}>
        <input type="hidden" name="layout" value={JSON.stringify(v)} />
        <div className="stack" style={{ gap: 8 }}>
          <div className="between">
            <h3>Sections</h3>
            <span className="small subtle" style={{ width: 64, textAlign: "center" }}>Show</span>
          </div>
          <ol className="section-list">
            {v.order.map((k, i) => {
              const s = sectionInfo(k);
              const locked = !can.has(k);
              return (
                <li key={k} style={locked ? { opacity: 0.55 } : undefined}>
                  <Movers i={i} n={v.order.length} name={s.label} onMove={(d) => setV({ ...v, order: move(v.order, i, d) })} />
                  <span className="what">
                    <b>{s.label}</b>
                    <span className="small subtle">{locked ? "Not shared with you by the agency" : s.hint}</span>
                  </span>
                  <span className="toggles">
                    <Switch
                      checked={!locked && !v.hidden.includes(k)}
                      disabled={locked}
                      label={`Show ${s.label}`}
                      onChange={(on) => setV({ ...v, hidden: on ? v.hidden.filter((x) => x !== k) : [...v.hidden, k] })}
                    />
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <Defaults value={v} onChange={setV} />
        {msg && <div className={`notice ${msg.ok ? "ok" : "err"}`} role="status">{msg.message}</div>}
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span />
          <button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save my view"}</button>
        </div>
      </form>
      {personal && (
        <form action={resetAct} style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
          <button className="btn ghost sm" type="submit" disabled={resetting}>Reset to the workspace default</button>
        </form>
      )}
    </div>
  );
}

function WorkspaceDefault({ initial, save }: { initial: Layout; save: Action }) {
  const [state, act, pending] = useActionState(save, null);
  const [v, setV] = useState<Layout>(initial);
  const toggle = (who: "team" | "clients", k: SectionKey, on: boolean) => {
    const set = new Set(v[who]);
    on ? set.add(k) : set.delete(k);
    setV({ ...v, [who]: [...set] });
  };
  return (
    <form action={act} className="stack" style={{ gap: 20 }}>
      <input type="hidden" name="layout" value={JSON.stringify(v)} />
      <p className="small muted">
        The starting layout for anyone who hasn’t customised their own. The <b>Clients</b> column is also a limit: client logins can never show a section you switch off there.
      </p>
      <div className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h3>Sections</h3>
          <span className="small subtle">
            <span style={{ display: "inline-block", width: 52, textAlign: "center" }}>Team</span>
            <span style={{ display: "inline-block", width: 52, textAlign: "center" }}>Clients</span>
          </span>
        </div>
        <ol className="section-list">
          {v.order.map((k, i) => {
            const s = sectionInfo(k);
            return (
              <li key={k}>
                <Movers i={i} n={v.order.length} name={s.label} onMove={(d) => setV({ ...v, order: move(v.order, i, d) })} />
                <span className="what">
                  <b>{s.label}</b>
                  <span className="small subtle">{s.hint}</span>
                </span>
                <span className="toggles">
                  <Switch checked={v.team.includes(k)} onChange={(on) => toggle("team", k, on)} label={`Show ${s.label} to the team by default`} />
                  <Switch checked={v.clients.includes(k)} onChange={(on) => toggle("clients", k, on)} label={`Allow ${s.label} for client logins`} />
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <Defaults value={v} onChange={setV} />
      {state && <div className={`notice ${state.ok ? "ok" : "err"}`} role="status">{state.message}</div>}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button type="button" className="btn ghost" onClick={() => setV(DEFAULT_LAYOUT)}>Reset to built-in default</button>
        <button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save workspace default"}</button>
      </div>
    </form>
  );
}

export function CustomizePanel({
  draft,
  allowed,
  personal,
  isClient,
  workspace,
  savePersonal,
  resetPersonal,
  saveWorkspace,
}: {
  draft: PersonalLayout;
  allowed: SectionKey[];
  personal: boolean;
  isClient: boolean;
  // Present only for owners/admins.
  workspace?: Layout;
  savePersonal: Action;
  resetPersonal: Action;
  saveWorkspace?: Action;
}) {
  const [tab, setTab] = useState<"me" | "ws">("me");
  const mine = <MyView draft={draft} allowed={allowed} personal={personal} isClient={isClient} save={savePersonal} reset={resetPersonal} />;
  if (!workspace || !saveWorkspace) return mine;
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="tabs" role="tablist" style={{ justifySelf: "start" }}>
        <button type="button" role="tab" aria-selected={tab === "me"} onClick={() => setTab("me")}>My view</button>
        <button type="button" role="tab" aria-selected={tab === "ws"} onClick={() => setTab("ws")}>Workspace default</button>
      </div>
      <div hidden={tab !== "me"}>{mine}</div>
      <div hidden={tab !== "ws"}>
        <WorkspaceDefault initial={workspace} save={saveWorkspace} />
      </div>
    </div>
  );
}
