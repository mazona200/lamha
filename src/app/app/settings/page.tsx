import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, TIMEZONES } from "@/lib/config";
import { deleteWorkspace, updateWorkspace } from "../actions";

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
          <h1>Settings</h1>
          <p className="muted small">Workspace-wide preferences. Your own password is under <Link href="/app/account">Account</Link>.</p>
        </div>
      </div>

      <section className="card" style={{ maxWidth: 640 }}>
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
              <label className="field" style={{ flex: "1 1 180px" }}>
                <span>Reporting currency <span className="hint">— every amount is converted to this</span></span>
                <select name="currency" defaultValue={org.currency}>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="field" style={{ flex: "1 1 180px" }}>
                <span>Timezone <span className="hint">— defines “today”</span></span>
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

      {s.role === "owner" && (
        <section className="card" style={{ maxWidth: 640, borderColor: "color-mix(in srgb, var(--bad) 40%, var(--border))" }}>
          <div className="card-head">
            <div>
              <h2>Delete workspace</h2>
              <div className="sub">Permanently deletes every client, number, connection and login in “{org.name}”. This can’t be undone.</div>
            </div>
          </div>
          <div className="card-body">
            <ActionForm action={deleteWorkspace}>
              <label className="field" style={{ flex: "1 1 240px" }}>
                Type the workspace name to confirm
                <input name="confirm" autoComplete="off" required />
              </label>
              <button className="btn danger" type="submit">Delete workspace</button>
            </ActionForm>
          </div>
        </section>
      )}
    </main>
  );
}
