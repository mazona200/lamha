import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { DesignPicker } from "@/components/DesignPicker";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, TIMEZONES } from "@/lib/config";
import { LANG_NAMES, LANGS } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { deleteWorkspace, saveBilling, saveDesign, setWorkspaceLanguage, updateWorkspace } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Settings") };
}
// Changing currency re-converts every stored amount.
export const maxDuration = 300;

export default async function Settings() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const t = await getT();
  const [pwBefore, pwAfter = ""] = t("Your own password is under {link}.").split("{link}");

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Workspace")}</span>
          <h1>{t("Settings")}</h1>
          <p className="muted small">{pwBefore}<Link href="/app/account">{t("Your account")}</Link>{pwAfter}</p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>{t("Design")}</h2>
            <div className="sub">{t("Theme, colour, logo and style — your team and every client login see this unless they pick their own.")}</div>
          </div>
        </div>
        <div className="card-body">
          <DesignPicker action={saveDesign} initial={{ theme: org.theme, color: org.brandColor, logo: org.logo, style: org.style }} workspace={org.name} submitLabel={t("Save design")} />
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>{t("Workspace")}</h2>
              <div className="sub">{t("Plan: Free beta")}</div>
            </div>
          </div>
          <div className="card-body">
            <ActionForm action={updateWorkspace} className="stack">
              <label className="field">
                {t("Agency name")}
                <input name="name" defaultValue={org.name} required />
              </label>
              <div className="row">
                <label className="field" style={{ flex: "1 1 160px" }}>
                  <span>{t("Reporting currency")} <span className="hint">{t("(all amounts)")}</span></span>
                  <select name="currency" defaultValue={org.currency}>
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </label>
                <label className="field" style={{ flex: "1 1 160px" }}>
                  <span>{t("Timezone")} <span className="hint">{t("(defines “today”)")}</span></span>
                  <select name="timezone" defaultValue={org.timezone}>
                    {TIMEZONES.map((tz) => <option key={tz}>{tz}</option>)}
                  </select>
                </label>
              </div>
              <div>
                <button className="btn" type="submit">{t("Save changes")}</button>
              </div>
            </ActionForm>
          </div>
        </section>

        <section className="card" id="language">
          <div className="card-head">
            <div>
              <h2>{t("Workspace language")}</h2>
              <div className="sub">{t("The default for teammates who haven’t picked their own, and for client logins.")}</div>
            </div>
          </div>
          <div className="card-body">
            <form action={setWorkspaceLanguage} className="row" style={{ alignItems: "end" }}>
              <label className="field" style={{ flex: "1 1 180px" }}>
                {t("Language")}
                <select name="lang" defaultValue={org.lang}>
                  {LANGS.map((l) => (
                    <option key={l} value={l} lang={l}>{LANG_NAMES[l]}</option>
                  ))}
                </select>
              </label>
              <button className="btn" type="submit">{t("Save")}</button>
            </form>
          </div>
        </section>

        <section className="card" id="billing">
          <div className="card-head">
            <div>
              <h2>{t("Billing details")}</h2>
              <div className="sub">{t("Printed on every invoice you create under Invoices.")}</div>
            </div>
          </div>
          <div className="card-body">
            <ActionForm action={saveBilling} className="stack">
              <label className="field">
                {t("Company legal name")}
                <input name="legalName" defaultValue={org.billing?.legalName ?? ""} placeholder={org.name} />
              </label>
              <label className="field">
                {t("Address")}
                <textarea name="address" rows={2} defaultValue={org.billing?.address ?? ""} />
              </label>
              <div className="row">
                <label className="field" style={{ flex: "1 1 140px" }}>
                  {t("Tax ID / commercial registry")}
                  <input name="taxId" defaultValue={org.billing?.taxId ?? ""} />
                </label>
                <label className="field" style={{ flex: "0 1 100px" }}>
                  {t("Tax %")}
                  <input name="taxPercent" inputMode="decimal" defaultValue={org.billing?.taxPercent ?? ""} placeholder="14" />
                </label>
                <label className="field" style={{ flex: "0 1 120px" }}>
                  {t("Pay within (days)")}
                  <input name="dueDays" inputMode="numeric" defaultValue={org.billing?.dueDays ?? ""} placeholder="14" />
                </label>
              </div>
              <label className="field">
                {t("Bank / payment details")}
                <textarea name="bank" rows={3} defaultValue={org.billing?.bank ?? ""} placeholder={t("Bank, account name, IBAN, InstaPay…")} />
              </label>
              <label className="field">
                {t("Footer note")} <span className="hint">{t("(optional)")}</span>
                <input name="footer" defaultValue={org.billing?.footer ?? ""} placeholder={t("Thank you for your business.")} />
              </label>
              <div><button className="btn" type="submit">{t("Save billing details")}</button></div>
            </ActionForm>
          </div>
        </section>

        {s.role === "owner" && (
          <section className="card" style={{ borderColor: "color-mix(in oklab, var(--bad) 40%, var(--border))" }}>
            <div className="card-head">
              <div>
                <h2>{t("Delete workspace")}</h2>
                <div className="sub">{t("Permanently deletes every client, number, connection and login in “{name}”.", { name: org.name })}</div>
              </div>
            </div>
            <div className="card-body">
              <ActionForm action={deleteWorkspace}>
                <label className="field" style={{ flex: "1 1 220px" }}>
                  {t("Type the workspace name to confirm")}
                  <input name="confirm" autoComplete="off" required />
                </label>
                <button className="btn danger" type="submit">{t("Delete workspace")}</button>
              </ActionForm>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
