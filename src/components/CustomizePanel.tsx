"use client";

import { useActionState, useState } from "react";
import type { Result } from "@/app/app/actions";
import { useClosingAction } from "./Tabs";
import { CHART_MODES, DEFAULT_LAYOUT, METRICS, PRESETS, SECTIONS, type Layout, type PersonalLayout, type SectionKey } from "@/lib/layout";

type Action = (prev: Result | null, fd: FormData) => Promise<Result>;

const RANGE_LABELS: Record<Layout["range"], string> = {
  today: "Today",
  yesterday: "Yesterday",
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

// One-click templates; picking one fills the editor, nothing is saved until Save.
function Presets({ onPick }: { onPick: (p: PersonalLayout, key: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h3>Start from a template</h3>
      <div className="presets" role="group" aria-label="Templates">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            className="preset"
            aria-pressed={picked === p.key}
            onClick={() => {
              setPicked(p.key);
              onPick(structuredClone(p.layout), p.key);
            }}
          >
            <b>{p.label}</b>
            <span>{p.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Headline-card pickers + default range/chart, shared by every editor.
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

// Editor for a single view (a person's own, or a client's default): one
// "Show" switch per section; sections the workspace doesn't allow are locked.
function ViewEditor({
  draft,
  allowed,
  lockedHint,
  note,
  saveLabel,
  save,
  reset,
  resetLabel,
  showReset,
  hidden = {},
  omit = [],
}: {
  draft: PersonalLayout;
  allowed: SectionKey[];
  lockedHint: string;
  note: string;
  saveLabel: string;
  save: Action;
  reset: Action;
  resetLabel: string;
  showReset: boolean;
  hidden?: Record<string, string>;
  // Sections that don't apply here (e.g. "Clients table" on a client's page).
  omit?: SectionKey[];
}) {
  const [state, act, pending] = useActionState(useClosingAction(save), null);
  const [resetState, resetAct, resetting] = useActionState(useClosingAction(reset), null);
  const [v, setV] = useState<PersonalLayout>(draft);
  const can = new Set(allowed);
  const msg = resetState ?? state;
  const extra = Object.entries(hidden).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <p className="small muted">{note}</p>
      <Presets onPick={(p) => setV(p)} />
      <form action={act} className="stack" style={{ gap: 20 }}>
        <input type="hidden" name="layout" value={JSON.stringify(v)} />
        {extra}
        <div className="stack" style={{ gap: 8 }}>
          <div className="between">
            <h3>Sections</h3>
            <span className="small subtle" style={{ width: 64, textAlign: "center" }}>Show</span>
          </div>
          <ol className="section-list">
            {v.order.map((k, i) => {
              if (omit.includes(k)) return null;
              const s = sectionInfo(k);
              const locked = !can.has(k);
              const shown = v.order.filter((x) => !omit.includes(x));
              const vi = shown.indexOf(k);
              // Swap with the neighbouring *visible* row, skipping omitted ones.
              const onMove = (d: -1 | 1) => {
                const target = shown[vi + d];
                if (!target) return;
                const order = [...v.order];
                const a = order.indexOf(k);
                const b = order.indexOf(target);
                [order[a], order[b]] = [order[b], order[a]];
                setV({ ...v, order });
              };
              return (
                <li key={k} style={locked ? { opacity: 0.55 } : undefined}>
                  <Movers i={vi} n={shown.length} name={s.label} onMove={onMove} />
                  <span className="what">
                    <b>{s.label}</b>
                    <span className="small subtle">{locked ? lockedHint : s.hint}</span>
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
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : saveLabel}</button>
        </div>
      </form>
      {showReset && (
        <form action={resetAct} style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
          {extra}
          <button className="btn ghost sm" type="submit" disabled={resetting}>{resetLabel}</button>
        </form>
      )}
    </div>
  );
}

function WorkspaceDefault({ initial, save }: { initial: Layout; save: Action }) {
  const [state, act, pending] = useActionState(useClosingAction(save), null);
  const [v, setV] = useState<Layout>(initial);
  const toggle = (who: "team" | "clients", k: SectionKey, on: boolean) => {
    const set = new Set(v[who]);
    on ? set.add(k) : set.delete(k);
    setV({ ...v, [who]: [...set] });
  };
  return (
    <div className="stack" style={{ gap: 20 }}>
      <p className="small muted">
        The starting layout for anyone without their own (or their client’s) layout. The <b>Clients</b> column is also a limit: client logins can never show a section you switch off there.
      </p>
      <Presets
        onPick={(p) => setV({ ...v, order: p.order, team: p.order.filter((k) => !p.hidden.includes(k)), headline: p.headline, range: p.range, chart: p.chart })}
      />
      <form action={act} className="stack" style={{ gap: 20 }}>
        <input type="hidden" name="layout" value={JSON.stringify(v)} />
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
    </div>
  );
}

export type ClientTarget = { id: number; name: string; draft: PersonalLayout; allowed: SectionKey[]; custom: boolean };

export function CustomizePanel({
  draft,
  allowed,
  personal,
  isClient,
  workspace,
  client,
  savePersonal,
  resetPersonal,
  saveWorkspace,
  saveClient,
  resetClient,
  designTab,
}: {
  draft: PersonalLayout;
  allowed: SectionKey[];
  personal: boolean;
  isClient: boolean;
  // Present only for owners/admins.
  workspace?: Layout;
  client?: ClientTarget;
  savePersonal: Action;
  resetPersonal: Action;
  saveWorkspace?: Action;
  saveClient?: Action;
  resetClient?: Action;
  // "My design" (theme + accent) editor, rendered by the server.
  designTab?: React.ReactNode;
}) {
  const [tab, setTab] = useState<"me" | "design" | "client" | "ws">("me");
  const mine = (
    <ViewEditor
      draft={draft}
      allowed={allowed}
      lockedHint="Not shared with you by the agency"
      note={isClient ? "Only you see these changes." : "Only you see these changes — everyone else keeps their own view."}
      saveLabel="Save my view"
      save={savePersonal}
      reset={resetPersonal}
      resetLabel="Reset to the default"
      showReset={personal}
      omit={isClient ? ["clients"] : []}
    />
  );
  const admin = Boolean(workspace && saveWorkspace);
  const tabs: { key: typeof tab; label: string }[] = [
    { key: "me", label: "My view" },
    ...(designTab ? [{ key: "design" as const, label: "My design" }] : []),
    ...(admin && client && saveClient ? [{ key: "client" as const, label: `${client.name} default` }] : []),
    ...(admin ? [{ key: "ws" as const, label: "Workspace default" }] : []),
  ];
  if (tabs.length === 1) return mine;
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="tabs" role="tablist" style={{ justifySelf: "start" }}>
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <div hidden={tab !== "me"}>{mine}</div>
      {designTab && <div hidden={tab !== "design"}>{designTab}</div>}
      {admin && client && saveClient && resetClient && (
        <div hidden={tab !== "client"}>
          <ViewEditor
            draft={client.draft}
            allowed={client.allowed}
            lockedHint="Switched off for clients in the workspace default"
            note={`What ${client.name}’s page and ${client.name}’s logins show, unless someone has saved their own view.`}
            saveLabel={`Save as ${client.name}’s default`}
            save={saveClient}
            reset={resetClient}
            resetLabel="Use the workspace default for this client"
            showReset={client.custom}
            hidden={{ clientId: String(client.id) }}
            omit={["clients"]}
          />
        </div>
      )}
      {admin && workspace && saveWorkspace && (
        <div hidden={tab !== "ws"}>
          <WorkspaceDefault initial={workspace} save={saveWorkspace} />
        </div>
      )}
    </div>
  );
}
