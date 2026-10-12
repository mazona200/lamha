import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { SubmitButton } from "@/components/SubmitButton";
import { getSession, startSession } from "@/lib/auth";
import { CURRENCIES, TIMEZONES } from "@/lib/config";
import { hashPassword } from "@/lib/crypto";
import { getDb, orgs, users } from "@/lib/db";

export const metadata = { title: "Create your workspace" };

async function signup(formData: FormData) {
  "use server";
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const agency = get("agency");
  const name = get("name");
  const email = get("email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const currency = get("currency");
  const timezone = get("timezone");
  const fail = (code: string) => redirect(`/signup?error=${code}`);

  if (!agency || !name) fail("missing");
  if (!/^\S+@\S+\.\S+$/.test(email)) fail("email");
  if (password.length < 10) fail("password");
  if (!(CURRENCIES as readonly string[]).includes(currency) || !(TIMEZONES as readonly string[]).includes(timezone)) fail("missing");
  if (formData.get("terms") !== "on") fail("terms");

  const db = getDb();
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (taken) fail("taken");

  const [org] = await db.insert(orgs).values({ name: agency, currency, timezone }).returning();
  const [user] = await db
    .insert(users)
    .values({ orgId: org.id, email, name, role: "owner", passwordHash: await hashPassword(password) })
    .returning();
  await startSession(user);
  redirect("/app/welcome");
}

const ERRORS: Record<string, string> = {
  missing: "Please fill in every field.",
  email: "Enter a valid email address.",
  password: "Use a password with at least 10 characters.",
  terms: "Please accept the Terms and Privacy Policy.",
  taken: "That email already has an account. Sign in instead.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/app");
  const { error } = await searchParams;
  return (
    <div className="public backdrop theme-dark">
      <PublicHeader minimal />
      <div className="auth">
        <form action={signup} className="card">
          <div>
            <h1>Create your agency workspace</h1>
            <p className="muted small" style={{ marginTop: 4 }}>Step 1 of 2 · Free during beta. No credit card.</p>
          </div>
          {error && <div className="notice err" role="alert">{ERRORS[error] ?? "Something went wrong."}</div>}
          <label className="field">
            Agency name
            <input name="agency" required autoFocus />
          </label>
          <label className="field">
            Your name
            <input name="name" autoComplete="name" required />
          </label>
          <label className="field">
            Work email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            <span>Password <span className="hint">(10+ characters)</span></span>
            <input name="password" type="password" autoComplete="new-password" minLength={10} required />
          </label>
          <div className="row">
            <label className="field" style={{ flex: "1 1 120px" }}>
              Report in
              <select name="currency" defaultValue="EGP">
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="field" style={{ flex: "2 1 160px" }}>
              Timezone
              <select name="timezone" defaultValue="Africa/Cairo">
                {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
          </div>
          <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" name="terms" required style={{ marginTop: 2 }} />
            <span>
              I agree to the <Link href="/terms" target="_blank">Terms</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>.
            </span>
          </label>
          <SubmitButton className="btn lg block" pendingText="Creating…">Create workspace</SubmitButton>
          <p className="small muted" style={{ textAlign: "center" }}>
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
        </form>
      </div>
      <PublicFooter />
    </div>
  );
}
