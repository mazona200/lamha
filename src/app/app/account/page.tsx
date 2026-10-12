import { ActionForm } from "@/components/ActionForm";
import { requireSession } from "@/lib/auth";
import { changePassword } from "../actions";

export default async function AccountPage() {
  const session = await requireSession();
  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">You</span>
          <h1>Your account</h1>
          <p className="muted small">Signed in as {session.name}</p>
        </div>
      </div>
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
