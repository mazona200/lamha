import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { DesignPicker } from "@/components/DesignPicker";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, TIMEZONES } from "@/lib/config";
import { deleteWorkspace, saveBilling, saveDesign, updateWorkspace } from "../actions";

export const dynamic = "force-dynamic";
// Changing currency re-converts every stored amount.
export const maxDuration = 300;

export default async function Settings() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">Workspace</span>
          <h1>Settings</h1>
          <p className="muted small">Your own password is under <Link href="/app/account">Your account</Link>.</p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Design</h2>
            <div className="sub">Theme, colour, logo and style — your team and every client login see this unless they pick their own.</div>
          </div>
        </div>
        <div className="card-body">
          <DesignPicker action={saveDesign} initial={{ theme: org.theme, color: org.brandColor, logo: org.logo, style: org.style }} workspace={org.name} submitLabel="Save design" />
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Workspace</h2>
              <div className="sub">Plan: Free beta</div>
            </div>
          </div>
          <div className="card-body">
            <ActionForm action={updateWorkspace} className="stack">
              <label className="field">
                Agency name
                <input name="name" defaultValue={org.name} required />
              </label>
              <div className="row">
                <label className="field" style={{ flex: "1 1 160px" }}>
                  <span>Reporting currency <span className="hint">(all amounts)</span></span>
                  <select name="currency" defaultValue={org.currency}>
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </label>
                <label className="field" style={{ flex: "1 1 160px" }}>
                  <span>Timezone <span className="hint">(defines “today”)</span></span>
                  <select name="timezone" defaultValue={org.timezone}>
                    {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
              </div>
              <div>
                <button className="btn" type="submit">Save changes</button>
              </div>
            </ActionForm>
          </div>
        </section>

        <section className="card" id="billing">
          <div className="card-head">
            <div>
              <h2>Billing details</h2>
              <div className="sub">Printed on every invoice you create under Invoices.</div>
            </div>
          </div>
          <div className="card-body">
            <ActionForm action={saveBilling} className="stack">
              <label className="field">
                Company legal name
                <input name="legalName" defaultValue={org.billing?.legalName ?? ""} placeholder={org.name} />
              </label>
              <label className="field">
                Address
                <textarea name="address" rows={2} defaultValue={org.billing?.address ?? ""} />
              </label>
              <div className="row">
                <label className="field" style={{ flex: "1 1 140px" }}>
                  Tax ID / commercial registry
                  <input name="taxId" defaultValue={org.billing?.taxId ?? ""} />
                </label>
                <label className="field" style={{ flex: "0 1 100px" }}>
                  Tax %
                  <input name="taxPercent" inputMode="decimal" defaultValue={org.billing?.taxPercent ?? ""} placeholder="14" />
                </label>
                <label className="field" style={{ flex: "0 1 120px" }}>
                  Pay within (days)
                  <input name="dueDays" inputMode="numeric" defaultValue={org.billing?.dueDays ?? ""} placeholder="14" />
                </label>
              </div>
              <label className="field">
                Bank / payment details
                <textarea name="bank" rows={3} defaultValue={org.billing?.bank ?? ""} placeholder={"Bank, account name, IBAN, InstaPay…"} />
              </label>
              <label className="field">
                Footer note <span className="hint">(optional)</span>
                <input name="footer" defaultValue={org.billing?.footer ?? ""} placeholder="Thank you for your business." />
              </label>
              <div><button className="btn" type="submit">Save billing details</button></div>
            </ActionForm>
          </div>
        </section>

        {s.role === "owner" && (
          <section className="card" style={{ borderColor: "color-mix(in oklab, var(--bad) 40%, var(--border))" }}>
            <div className="card-head">
              <div>
                <h2>Delete workspace</h2>
                <div className="sub">Permanently deletes every client, number, connection and login in “{org.name}”.</div>
              </div>
            </div>
            <div className="card-body">
              <ActionForm action={deleteWorkspace}>
                <label className="field" style={{ flex: "1 1 220px" }}>
                  Type the workspace name to confirm
                  <input name="confirm" autoComplete="off" required />
                </label>
                <button className="btn danger" type="submit">Delete workspace</button>
              </ActionForm>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
