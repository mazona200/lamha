import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Nav } from "@/components/Nav";
import { requireSession } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/session";

async function logout() {
  "use server";
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  let links = [
    { href: "/", label: "Overview" },
    { href: "/admin/clients", label: "Clients & logins" },
    { href: "/admin/connections", label: "Connections" },
    { href: "/admin/sync", label: "Sync log" },
  ];
  if (session.role === "client" && session.clientId != null) {
    const [c] = await getDb().select().from(clients).where(eq(clients.id, session.clientId));
    links = c ? [{ href: `/clients/${c.slug}`, label: c.name }] : [];
  }

  return (
    <>
      <header className="topbar">
        <Link href="/" aria-label="Dashboard home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo" src="/logo-lockup-white.png" alt="Dblshot" />
        </Link>
        <Nav links={links} />
        <div className="who">
          <span>{session.name}</span>
          <Link href="/account" style={{ color: "inherit" }}>Account</Link>
          <form action={logout}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </header>
      {children}
      <footer className="foot">
        Spend and revenue in other currencies are converted at daily rates.{" "}
        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates by Exchange Rate API</a>
      </footer>
    </>
  );
}
