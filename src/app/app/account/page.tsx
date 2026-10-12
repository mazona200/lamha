import { eq } from "drizzle-orm";
import { ActionForm } from "@/components/ActionForm";
import { PersonalDesign } from "@/components/PersonalDesign";
import { getOrg, requireSession } from "@/lib/auth";
import { getDb, users } from "@/lib/db";
import { changePassword, savePersonalDesign } from "../actions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const [me] = await getDb().select({ design: users.design }).from(users).where(eq(users.id, session.userId));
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
