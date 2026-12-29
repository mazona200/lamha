import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicFooter, PublicHeader, rich } from "@/components/PublicChrome";
import { PackageBuilder } from "@/components/PackageBuilder";
import { SubmitButton } from "@/components/SubmitButton";
import { packageFromForm, packageFromQuery } from "@/lib/plans";
import { getSession, startSession } from "@/lib/auth";
import { callerIp, signupLimits, takeAttempt } from "@/lib/throttle";
import { CURRENCIES, SITE, TIMEZONES } from "@/lib/config";
import { hashPassword } from "@/lib/crypto";
import { getDb, orgs, users } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { Select } from "@/components/Select";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Create your workspace") };
}

async function signup(formData: FormData) {
  "use server";
  if (SITE.isPrivate) redirect("/login");
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const agency = get("agency");
  const name = get("name");
  const email = get("email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const currency = get("currency");
  const timezone = get("timezone");
  const pkg = packageFromForm(formData);
  const fail = (code: string) => redirect(`/signup?error=${code}`);

  if (!agency || !name) fail("missing");
  if (!/^\S+@\S+\.\S+$/.test(email)) fail("email");
  if (password.length < 10) fail("password");
  if (!(CURRENCIES as readonly string[]).includes(currency) || !(TIMEZONES as readonly string[]).includes(timezone)) fail("missing");
  if (formData.get("terms") !== "on") fail("terms");
  if (!pkg) fail("plan");

  if (!(await takeAttempt(signupLimits(await callerIp()))).ok) fail("wait");

  const db = getDb();
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (taken) fail("taken");

  // Whoever signs up in Arabic gets an Arabic workspace (startSession sets the cookie from it).
  const [org] = await db.insert(orgs).values({ name: agency, currency, timezone, lang: await getLang(), plan: "custom", package: pkg }).returning();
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
  plan: "Pick at least one platform.",
  wait: "Too many sign-ups from this connection. Try again in an hour.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string; platforms?: string; clients?: string }> }) {
  if (await getSession()) redirect("/app");
  if (SITE.isPrivate) redirect("/login");
  const { error, platforms, clients } = await searchParams;
  const t = await getT();
  return (
    <div className="public backdrop theme-dark auth-page">
      <div className="aurora" aria-hidden><i /><i /><i /></div>
      <PublicHeader minimal />
      <form action={signup} className="auth-wide">
        <div className="card auth-card auth-a">
          <div className="auth-title">
            <span className="eyebrow">{t("Free during beta")}</span>
            <h1>{t("Create your agency workspace")}</h1>
            <p className="muted">{t("Every client's ads in one place, by tomorrow morning.")}</p>
          </div>
          {error && <div className="notice err" role="alert">{t(ERRORS[error] ?? "Something went wrong.")}</div>}
          <label className="field">
            {t("Agency name")}
            <input name="agency" required autoFocus />
          </label>
          <div className="row">
            <label className="field" style={{ flex: "1 1 160px" }}>
              {t("Your name")}
              <input name="name" autoComplete="name" required />
            </label>
            <label className="field" style={{ flex: "1 1 200px" }}>
              {t("Work email")}
              <input name="email" type="email" autoComplete="email" required />
            </label>
          </div>
          <label className="field">
            <span>{t("Password")} <span className="hint">{t("(10+ characters)")}</span></span>
            <input name="password" type="password" autoComplete="new-password" minLength={10} required />
          </label>
          <div className="row">
            <label className="field" style={{ flex: "1 1 120px" }}>
              {t("Report in")}
              <Select name="currency" defaultValue="EGP">
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </label>
            <label className="field" style={{ flex: "2 1 160px" }}>
              {t("Timezone")}
              <Select name="timezone" defaultValue="Africa/Cairo">
                {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </label>
          </div>
        </div>

        <div className="card auth-card auth-b">
          <div className="auth-title">
            <h2>{t("Build your package")}</h2>
            <p className="muted small">{t("Pay only for the platforms you run and the clients you manage.")}</p>
          </div>
          <PackageBuilder initial={packageFromQuery(platforms, clients)} />
        </div>

        <div className="card auth-card auth-c">
          <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" name="terms" required style={{ marginTop: 2 }} />
            <span>
              {rich(t("I agree to the {terms} and {privacy}."), {
                terms: <Link href="/terms" target="_blank">{t("Terms")}</Link>,
                privacy: <Link href="/privacy" target="_blank">{t("Privacy Policy")}</Link>,
              })}
            </span>
          </label>
          <SubmitButton className="btn lg block glow" pendingText={t("Creating…")}>{t("Create workspace")} →</SubmitButton>
          <p className="small muted" style={{ textAlign: "center", margin: 0 }}>
            {rich(t("Already have an account? {link}"), { link: <Link href="/login">{t("Sign in")}</Link> })}
          </p>
        </div>
      </form>
      <PublicFooter />
    </div>
  );
}
