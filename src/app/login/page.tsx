import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { AuthShowcase } from "@/components/AuthShowcase";
import { EmailField } from "@/components/EmailField";
import { SubmitButton } from "@/components/SubmitButton";
import { getSession, startSession } from "@/lib/auth";
import { verifyNothing, verifyPassword } from "@/lib/crypto";
import { BRAND, SITE } from "@/lib/config";
import { clients, getDb, users } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { callerIp, loginLimits, takeAttempt } from "@/lib/throttle";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Sign in") };
}

async function login(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const [user] = await getDb().select().from(users).where(eq(users.email, email));
  const attempt = await takeAttempt(loginLimits(email, await callerIp()));
  if (!attempt.ok) redirect("/login?error=wait");
  if (!user) await verifyNothing(password);
  if (!user || !(await verifyPassword(password, user.passwordHash))) redirect("/login?error=1");
  await attempt.done();
  await startSession(user);
  // Client logins go straight to their own dashboard.
  if (user.role === "client" && user.clientId != null) {
    const [c] = await getDb().select({ slug: clients.slug }).from(clients).where(eq(clients.id, user.clientId));
    if (c) redirect(`/app/clients/${c.slug}`);
  }
  redirect("/app");
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/app");
  const { error } = await searchParams;
  const t = await getT();
  return (
    <div className="public backdrop theme-light tpl tpl-flow auth-page">
      <div className="aurora" aria-hidden><i /><i /><i /></div>
      <PublicHeader minimal />
      <div className="auth-split">
        <form action={login} className="card auth-card auth-login">
          <div className="auth-title">
            <span className="eyebrow">{BRAND.name}</span>
            <h1>{t("Welcome back")}</h1>
            <p className="muted">{t("Sign in to your agency or client dashboard.")}</p>
          </div>
          {error && <div className="notice err" role="alert">{error === "wait" ? t("Too many tries. Wait 15 minutes, then try again.") : t("That email and password don’t match.")}</div>}
          <label className="field">
            {t("Email")}
            <EmailField autoComplete="username" required autoFocus />
          </label>
          <label className="field">
            {t("Password")}
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <SubmitButton className="btn lg block glow" pendingText={t("Signing in…")}>{t("Sign in")} →</SubmitButton>
          {!SITE.isPrivate && (
            <>
              <div className="auth-or"><span>{t("New here?")}</span></div>
              <Link href="/signup" className="btn secondary lg block">{t("Create a workspace")}</Link>
            </>
          )}
        </form>
        <AuthShowcase />
      </div>
      <PublicFooter />
    </div>
  );
}
