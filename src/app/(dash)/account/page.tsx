import { ActionForm } from "@/components/ActionForm";
import { requireSession } from "@/lib/auth";
import { changePassword } from "../admin/actions";

export default async function AccountPage() {
  const session = await requireSession();
  return (
    <main>
      <div className="page-head">
        <div>
          <h1>Your account</h1>
          <p className="muted">Signed in as {session.name}</p>
        </div>
      </div>
      <section className="card stack" style={{ maxWidth: 460 }}>
        <h2>Change password</h2>
        <ActionForm action={changePassword} className="stack">
          <label className="field">
            Current password
            <input name="current" type="password" autoComplete="current-password" required />
          </label>
          <label className="field">
            New password (10+ characters)
            <input name="next" type="password" autoComplete="new-password" minLength={10} required />
          </label>
          <button className="btn" type="submit">Change password</button>
        </ActionForm>
      </section>
    </main>
  );
}
