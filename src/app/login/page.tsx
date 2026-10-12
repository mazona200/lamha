import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { SubmitButton } from "@/components/SubmitButton";
import { getSession, startSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/crypto";
import { clients, getDb, users } from "@/lib/db";

export const metadata = { title: "Sign in" };

async function login(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const [user] = await getDb().select().from(users).where(eq(users.email, email));
  if (!user || !(await verifyPassword(password, user.passwordHash))) redirect("/login?error=1");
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
  return (
    <div className="public backdrop theme-dark">
      <PublicHeader minimal />
      <div className="auth">
        <form action={login} className="card">
          <div>
            <h1>Welcome back</h1>
            <p className="muted small" style={{ marginTop: 4 }}>Sign in to your agency or client dashboard.</p>
          </div>
          {error && <div className="notice err" role="alert">That email and password don’t match.</div>}
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="username" required autoFocus />
          </label>
          <label className="field">
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <SubmitButton className="btn lg block" pendingText="Signing in…">Sign in</SubmitButton>
          <p className="small muted" style={{ textAlign: "center" }}>
            New agency? <Link href="/signup">Create a workspace</Link>
          </p>
        </form>
      </div>
      <PublicFooter />
    </div>
  );
}
