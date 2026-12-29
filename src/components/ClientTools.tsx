import { IconEdit } from "./icons";
import { addNote, deleteNote, updateClientPlan } from "@/app/app/actions";
import type { ChartNote } from "@/lib/pacing";
import { getT } from "@/lib/i18n/server";
import { RESULT_TYPES } from "@/lib/layout";
import { ActionForm } from "./ActionForm";
import { Modal } from "./Tabs";
import { WhatsAppShare } from "./WhatsAppShare";
import { Select } from "./Select";

// Header tools for agency staff: notes on the chart, budget & fees, WhatsApp.

export async function NotesButton({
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
  const t = await getT();
  return (
    <Modal
      wide
      trigger={<button type="button" className="btn secondary"><IconEdit />{t("Notes")}{notes.length ? <span className="badge plain" style={{ marginInlineStart: 4 }}>{notes.length}</span> : null}</button>}
      title={t("Notes on the chart")}
      subtitle={t("Mark what happened on a day — a new creative, a promo, a price change. Notes show as dots under the chart.")}
    >
      <div className="stack" style={{ gap: 18 }}>
        <ActionForm action={addNote} className="stack" resetOnSuccess>
          <div className="row">
            <label className="field" style={{ flex: "0 1 170px" }}>
              {t("Date")}
              <input type="date" name="date" defaultValue={today} required />
            </label>
            {fixedClient ? (
              <input type="hidden" name="clientId" value={fixedClient.id} />
            ) : (
              <label className="field" style={{ flex: "1 1 180px" }}>
                {t("Client")}
                <Select name="clientId" defaultValue="">
                  <option value="">{t("All clients (agency-wide)")}</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </label>
            )}
          </div>
          <label className="field">
            {t("Note")}
            <input name="text" maxLength={280} required placeholder={t("e.g. Launched new UGC creatives")} />
          </label>
          <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" name="visibleToClient" defaultChecked /> {t("Clients can see this note")}
          </label>
          <div>
            <button className="btn" type="submit">{t("Add note")}</button>
          </div>
        </ActionForm>
        <div className="stack" style={{ gap: 6 }}>
          <h3>{t("In this period")}</h3>
          {notes.length === 0 && <p className="small subtle">{t("No notes in the selected dates.")}</p>}
          {notes.map((n) => (
            <div key={n.id} className="note-row">
              <span className="num small subtle">{n.date}</span>
              <span style={{ flex: 1 }}>
                {n.text}
                {n.client && !fixedClient ? <span className="small subtle"> · {n.client}</span> : null}
                {!n.visibleToClient && <span className="badge plain" style={{ marginInlineStart: 6 }}>{t("Team only")}</span>}
              </span>
              <form action={deleteNote}>
                <input type="hidden" name="id" value={n.id} />
                <button className="btn ghost sm" type="submit" aria-label={t("Delete note from {date}", { date: n.date })}>{t("Delete")}</button>
              </form>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export async function PlanButton({
  client,
  currency,
}: {
  client: { id: number; name: string; resultType: string; monthlyBudget: number | null; monthlyFee: number | null; feePercent: number | null; targetCpr: number | null; targetRoas: number | null; whatsapp: string | null };
  currency: string;
}) {
  const t = await getT();
  return (
    <Modal
      trigger={<button type="button" className="btn secondary">{t("Client settings")}</button>}
      title={t("{name} settings", { name: client.name })}
      subtitle={t("What counts as a result, goals, the monthly budget (for pacing), your fees (for the Profit page) and the client’s WhatsApp.")}
    >
      <ActionForm action={updateClientPlan} className="stack">
        <input type="hidden" name="id" value={client.id} />
        <label className="field">
          <span>{t("A “result” for this client is")} <span className="hint">{t("(drives cost per result)")}</span></span>
          <Select name="resultType" defaultValue={client.resultType}>
            {RESULT_TYPES.map((r) => <option key={r.key} value={r.key}>{t(r.label)}</option>)}
          </Select>
        </label>
        <div className="row">
          <label className="field" style={{ flex: "1 1 160px" }}>
            <span>{t("Target cost per result")} <span className="hint">({t("{currency}, optional", { currency })})</span></span>
            <input name="targetCpr" inputMode="decimal" defaultValue={client.targetCpr ?? ""} placeholder={t("e.g. {n}", { n: "300" })} />
          </label>
          <label className="field" style={{ flex: "1 1 120px" }}>
            <span>{t("Target ROAS")} <span className="hint">{t("(optional)")}</span></span>
            <input name="targetRoas" inputMode="decimal" defaultValue={client.targetRoas ?? ""} placeholder={t("e.g. {n}", { n: "3" })} />
          </label>
        </div>
        <label className="field">
          <span>{t("Monthly ad budget")} <span className="hint">({currency})</span></span>
          <input name="monthlyBudget" inputMode="decimal" defaultValue={client.monthlyBudget ?? ""} placeholder={t("e.g. {n}", { n: "250000" })} />
        </label>
        <div className="row">
          <label className="field" style={{ flex: "1 1 160px" }}>
            <span>{t("Monthly retainer")} <span className="hint">({currency})</span></span>
            <input name="monthlyFee" inputMode="decimal" defaultValue={client.monthlyFee ?? ""} placeholder={t("e.g. {n}", { n: "30000" })} />
          </label>
          <label className="field" style={{ flex: "1 1 120px" }}>
            <span>{t("% of ad spend")}</span>
            <input name="feePercent" inputMode="decimal" defaultValue={client.feePercent ?? ""} placeholder={t("e.g. {n}", { n: "10" })} />
          </label>
        </div>
        <label className="field">
          <span>{t("Client WhatsApp")} <span className="hint">{t("(country code + number)")}</span></span>
          <input name="whatsapp" inputMode="tel" defaultValue={client.whatsapp ?? ""} placeholder="201001234567" />
        </label>
        <div>
          <button className="btn" type="submit">{t("Save")}</button>
        </div>
      </ActionForm>
    </Modal>
  );
}

export async function ShareButton({ en, ar, phone, ai }: { en: string; ar: string; phone: string | null; ai?: { clientSlug: string; from: string; to: string } }) {
  const t = await getT();
  return (
    <Modal wide trigger={<button type="button" className="btn wa">{t("Share on WhatsApp")}</button>} title={t("Share report on WhatsApp")} subtitle={t("A short summary of the selected dates, with a link to the live dashboard.")}>
      <WhatsAppShare en={en} ar={ar} phone={phone} ai={ai} />
    </Modal>
  );
}
