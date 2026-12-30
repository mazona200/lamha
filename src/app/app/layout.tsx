import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AnalystPanel } from "@/components/AnalystPanel";
import { AppShell, type NavGroup } from "@/components/AppShell";
import { getOrg, requireSession } from "@/lib/auth";
import { BRAND } from "@/lib/config";
import { clients, connections, getDb, users } from "@/lib/db";
import { ACTIONS_ENABLED } from "@/lib/platforms/meta";
import { SESSION_COOKIE } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { setMyLanguage } from "./actions";

async function logout() {
  "use server";
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const db = getDb();
  const [me] = await db.select({ email: users.email, design: users.design }).from(users).where(eq(users.id, session.userId));
  // A person's own design wins; anything they haven't set follows the agency.

  // Slug → name for the AI analyst (client logins only ever get their own).
  const visibleClients = await db.select({ slug: clients.slug, name: clients.name, id: clients.id }).from(clients).where(eq(clients.orgId, session.orgId));
  const clientNames = Object.fromEntries(
    visibleClients.filter((c) => session.role !== "client" || c.id === session.clientId).map((c) => [c.slug, c.name]),
  );

  const places = Object.entries(clientNames).map(([slug, name]) => ({ name, href: `/app/clients/${slug}` })).sort((a, b) => a.name.localeCompare(b.name));

  let groups: NavGroup[];
  if (session.role === "client") {
    const [c] = session.clientId != null ? await db.select().from(clients).where(eq(clients.id, session.clientId)) : [];
    groups = [
      {
        links: c
          ? [
              { href: `/app/clients/${c.slug}`, label: c.name, icon: "flow" },
              { href: "/app/briefing", label: "Briefing", icon: "brief" },
              { href: `/app/clients/${c.slug}/details`, label: "Details", icon: "list" },
              { href: "/app/ledger", label: "What we caught", icon: "receipt" },
            ]
          : [],
      },
      { label: "You", account: true, links: [{ href: "/app/account", label: "Your account", icon: "settings" }] },
    ];
  } else {
    const broken = await db
      .select({ p: connections.platform })
      .from(connections)
      .where(and(eq(connections.orgId, session.orgId), ne(connections.status, "connected")));
    groups = [
      {
        links: [
          { href: "/app", label: "Home", icon: "home" },
          { href: "/app/flow", label: "Flow", icon: "flow" },
          { href: "/app/briefing", label: "Briefing", icon: "brief" },
          { href: "/app/mixer", label: "Mixer", icon: "mixer" },
          { href: "/app/clients", label: "Clients", icon: "users" },
        ],
      },
      {
        label: "Reports",
        icon: "chart",
        links: [
          { href: "/app/overview", label: "Overview", icon: "chart" },
          { href: "/app/creatives", label: "Creatives", icon: "layers" },
          { href: "/app/profit", label: "Profit", icon: "layers" },
          { href: "/app/delivery", label: "Delivery", icon: "layers" },
        ],
      },
      {
        label: "Tools",
        icon: "tools",
        links: [
          // Only where pausing is switched on; elsewhere the site is read-only.
          ...(ACTIONS_ENABLED ? [{ href: "/app/controls", label: "Controls", icon: "settings" as const }] : []),
          { href: "/app/ledger", label: "Value ledger", icon: "receipt" },
          { href: "/app/invoices", label: "Invoices", icon: "receipt" },
          { href: "/app/audits", label: "Prospect audits", icon: "users" },
        ],
      },
      {
        label: "Data",
        icon: "plug",
        links: [
          { href: "/app/connections", label: "Connections", icon: "plug", badge: broken.length ? `${broken.length}` : undefined },
          { href: "/app/stores", label: "Stores & true ROAS", icon: "chart" },
          { href: "/app/import", label: "Delivery reports", icon: "receipt" },
          { href: "/app/manual", label: "Manual data", icon: "edit" },
        ],
      },
      {
        label: "Workspace",
        account: true,
        links: [
          { href: "/app/team", label: "Team & client logins", icon: "team" },
          { href: "/app/settings", label: "Settings", icon: "settings" },
          { href: "/app/account", label: "Your account", icon: "edit" },
        ],
      },
    ];
  }

  // Labels go through the dictionary; client names aren't in it and pass through.
  const t = await getT();
  const translated = groups.map((g) => ({ ...g, label: g.label && t(g.label), links: g.links.map((l) => ({ ...l, label: t(l.label) })) }));

  return (
    <AppShell brand={BRAND.name} workspace={org.name} logo={org.logo} look={(await cookies()).get("tone")?.value === "light" ? "light" : "dark"} places={places} home={session.role === "client" ? places[0]?.href ?? "/app" : "/app"} user={{ name: session.name, email: me?.email ?? "" }} groups={translated} logout={logout} switchLang={setMyLanguage}>
      {children}
      <AnalystPanel isClient={session.role === "client"} clientNames={clientNames} />
      <footer className="app-foot">
        {t("Amounts in {currency}; other currencies converted at daily rates.", { currency: org.currency })}{" "}
        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
          {t("Rates by Exchange Rate API")}
        </a>
      </footer>
    </AppShell>
  );
}
