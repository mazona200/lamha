import { addNote, deleteNote, updateClientPlan } from "@/app/app/actions";
import type { ChartNote } from "@/lib/pacing";
import { RESULT_TYPES } from "@/lib/layout";
import { ActionForm } from "./ActionForm";
import { Modal } from "./Tabs";
import { WhatsAppShare } from "./WhatsAppShare";

// Header tools for agency staff: notes on the chart, budget & fees, WhatsApp.

export function NotesButton({
  notes,
  clients,
  fixedClient,
  today,
}: {
  notes: ChartNote[];
  clients: { id: number; name: string }[];
  fixedClient?: { id: number; name: string };
  today: string;
}) {
  return (
    <Modal
      wide
      trigger={<button type="button" className="btn secondary">✎ Notes{notes.length ? <span className="badge plain" style={{ marginLeft: 4 }}>{notes.length}</span> : null}</button>}
      title="Notes on the chart"
      subtitle="Mark what happened on a day — a new creative, a promo, a price change. Notes show as dots under the chart."
    >
      <div className="stack" style={{ gap: 18 }}>
        <ActionForm action={addNote} className="stack" resetOnSuccess>
          <div className="row">
            <label className="field" style={{ flex: "0 1 170px" }}>
              Date
              <input type="date" name="date" defaultValue={today} required />
            </label>
            {fixedClient ? (
              <input type="hidden" name="clientId" value={fixedClient.id} />
            ) : (
              <label className="field" style={{ flex: "1 1 180px" }}>
                Client
                <select name="clientId" defaultValue="">
                  <option value="">All clients (agency-wide)</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <label className="field">
            Note
            <input name="text" maxLength={280} required placeholder="e.g. Launched new UGC creatives" />
          </label>
          <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" name="visibleToClient" defaultChecked /> Clients can see this note
          </label>
          <div>
            <button className="btn" type="submit">Add note</button>
          </div>
        </ActionForm>
        <div className="stack" style={{ gap: 6 }}>
          <h3>In this period</h3>
          {notes.length === 0 && <p className="small subtle">No notes in the selected dates.</p>}
          {notes.map((n) => (
            <div key={n.id} className="note-row">
              <span className="num small subtle">{n.date}</span>
              <span style={{ flex: 1 }}>
                {n.text}
                {n.client && !fixedClient ? <span className="small subtle"> · {n.client}</span> : null}
                {!n.visibleToClient && <span className="badge plain" style={{ marginLeft: 6 }}>Team only</span>}
              </span>
              <form action={deleteNote}>
                <input type="hidden" name="id" value={n.id} />
                <button className="btn ghost sm" type="submit" aria-label={`Delete note from ${n.date}`}>Delete</button>
              </form>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function PlanButton({
  client,
  currency,
}: {
  client: { id: number; name: string; resultType: string; monthlyBudget: number | null; monthlyFee: number | null; feePercent: number | null; targetCpr: number | null; targetRoas: number | null; whatsapp: string | null };
  currency: string;
}) {
  return (
    <Modal
      trigger={<button type="button" className="btn secondary">Client settings</button>}
      title={`${client.name} settings`}
      subtitle="What counts as a result, goals, the monthly budget (for pacing), your fees (for the Profit page) and the client’s WhatsApp."
    >
      <ActionForm action={updateClientPlan} className="stack">
        <input type="hidden" name="id" value={client.id} />
        <label className="field">
          <span>A “result” for this client is <span className="hint">(drives cost per result)</span></span>
          <select name="resultType" defaultValue={client.resultType}>
            {RESULT_TYPES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
        </label>
        <div className="row">
          <label className="field" style={{ flex: "1 1 160px" }}>
            <span>Target cost per result <span className="hint">({currency}, optional)</span></span>
            <input name="targetCpr" inputMode="decimal" defaultValue={client.targetCpr ?? ""} placeholder="e.g. 300" />
          </label>
          <label className="field" style={{ flex: "1 1 120px" }}>
            <span>Target ROAS <span className="hint">(optional)</span></span>
            <input name="targetRoas" inputMode="decimal" defaultValue={client.targetRoas ?? ""} placeholder="e.g. 3" />
          </label>
        </div>
        <label className="field">
          <span>Monthly ad budget <span className="hint">({currency})</span></span>
          <input name="monthlyBudget" inputMode="decimal" defaultValue={client.monthlyBudget ?? ""} placeholder="e.g. 250000" />
        </label>
        <div className="row">
          <label className="field" style={{ flex: "1 1 160px" }}>
            <span>Monthly retainer <span className="hint">({currency})</span></span>
            <input name="monthlyFee" inputMode="decimal" defaultValue={client.monthlyFee ?? ""} placeholder="e.g. 30000" />
          </label>
          <label className="field" style={{ flex: "1 1 120px" }}>
            <span>% of ad spend</span>
            <input name="feePercent" inputMode="decimal" defaultValue={client.feePercent ?? ""} placeholder="e.g. 10" />
          </label>
        </div>
        <label className="field">
          <span>Client WhatsApp <span className="hint">(country code + number)</span></span>
          <input name="whatsapp" inputMode="tel" defaultValue={client.whatsapp ?? ""} placeholder="201001234567" />
        </label>
        <div>
          <button className="btn" type="submit">Save</button>
        </div>
      </ActionForm>
    </Modal>
  );
}

export function ShareButton({ en, ar, phone, ai }: { en: string; ar: string; phone: string | null; ai?: { clientSlug: string; from: string; to: string } }) {
  return (
    <Modal wide trigger={<button type="button" className="btn wa">Share on WhatsApp</button>} title="Share report on WhatsApp" subtitle="A short summary of the selected dates, with a link to the live dashboard.">
      <WhatsAppShare en={en} ar={ar} phone={phone} ai={ai} />
    </Modal>
  );
}
