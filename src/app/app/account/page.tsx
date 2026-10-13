import { eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { PersonalDesign } from "@/components/PersonalDesign";
import { getOrg, requireSession } from "@/lib/auth";
import { getDb, users } from "@/lib/db";
import { emailReady } from "@/lib/email";
import { changePassword, saveDigest, savePersonalDesign, sendTestDigest } from "../actions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const [me] = await getDb().select({ design: users.design, digest: users.digest, email: users.email }).from(users).where(eq(users.id, session.userId));
  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">You</span>
          <h1>Your account</h1>
          <p className="muted small">Signed in as {session.name}</p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Appearance</h2>
            <div className="sub">Your own theme, colour and style. Anything left on “Default” follows {org.name}’s design.</div>
          </div>
        </div>
        <div className="card-body">
          <PersonalDesign
            initial={me?.design ?? { theme: null, color: null }}
            agency={{ theme: org.theme, color: org.brandColor, style: org.style }}
            workspace={org.name}
            logo={org.logo}
            action={savePersonalDesign}
          />
        </div>
      </section>

      <section className="card" style={{ maxWidth: 640 }}>
        <div className="card-head">
          <div>
            <h2>Morning summary</h2>
            <div className="sub">An email to {me?.email} after the daily sync: yesterday’s numbers, what needs attention and the biggest clients.</div>
          </div>
        </div>
        <div className="card-body stack" style={{ gap: 14 }}>
          {!emailReady() && <p className="notice warn small">Email sending isn’t switched on for this app yet, so nothing is sent for now. Your choice is saved and starts working once it is.</p>}
          <ActionForm action={saveDigest}>
            <label className="row" style={{ alignItems: "center", gap: 8 }}>
              <input type="checkbox" name="digest" defaultChecked={me?.digest ?? false} />
              <span>Email me a morning summary</span>
            </label>
            <button className="btn sm" type="submit">Save</button>
          </ActionForm>
          <ActionForm action={sendTestDigest}>
            <Link href="/app/account/digest" className="btn secondary sm">Preview</Link>
            <button className="btn ghost sm" type="submit">Send me one now</button>
          </ActionForm>
        </div>
      </section>

      <section className="card" style={{ maxWidth: 480 }}>
        <div className="card-head">
          <h2>Change password</h2>
        </div>
        <div className="card-body">
          <ActionForm action={changePassword} className="stack" resetOnSuccess>
            <label className="field">
              Current password
              <input name="current" type="password" autoComplete="current-password" required />
            </label>
            <label className="field">
              <span>New password <span className="hint">(10+ characters)</span></span>
              <input name="next" type="password" autoComplete="new-password" minLength={10} required />
            </label>
            <div>
              <button className="btn" type="submit">Change password</button>
            </div>
          </ActionForm>
        </div>
      </section>
    </main>
  );
}
