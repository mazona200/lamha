import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { ColorField } from "@/components/ColorField";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, TIMEZONES } from "@/lib/config";
import { deleteWorkspace, updateBranding, updateWorkspace } from "../actions";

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
                <span>Reporting currency <span className="hint">(all amounts)</span></span>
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

      <section className="card" style={{ maxWidth: 640 }}>
        <div className="card-head">
          <div>
            <h2>Branding</h2>
            <div className="sub">Your logo and colour replace ours across the app — including what your clients see.</div>
          </div>
        </div>
        <div className="card-body">
          <ActionForm action={updateBranding} className="stack" encType="multipart/form-data">
            <div className="row" style={{ alignItems: "center" }}>
              {org.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={org.logo} alt="Current logo" className="brand-logo" style={{ maxHeight: 44, background: "var(--surface-2)", padding: 6, borderRadius: 8 }} />
              ) : (
                <span className="subtle small">No logo yet</span>
              )}
            </div>
            <label className="field">
              <span>Logo <span className="hint">(PNG, JPG, WebP or SVG, under 300 KB; a wide logo works best)</span></span>
              <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
            </label>
            {org.logo && (
              <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" name="removeLogo" /> Remove current logo
              </label>
            )}
            <label className="field" style={{ maxWidth: 260 }}>
              <span>Brand colour <span className="hint">(leave blank for default)</span></span>
              <ColorField name="brandColor" defaultValue={org.brandColor ?? ""} fallback="#4a3aa7" />
            </label>
            <div>
              <button className="btn" type="submit">Save branding</button>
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
