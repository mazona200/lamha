import { and, asc, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomizePanel } from "@/components/CustomizePanel";
import { FilterBar } from "@/components/FilterBar";
import { IconSettings } from "@/components/icons";
import { Modal } from "@/components/Tabs";
import { Report } from "@/components/Report";
import { getOrg, requireSession } from "@/lib/auth";
import { adAccounts, clients, connections, getDb, manualEntries, syncRuns, users } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { sanitizeLayout } from "@/lib/layout";
import { parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";
import { saveLayout } from "./actions";
import { SOURCE_ORDER } from "@/lib/sources";

export const dynamic = "force-dynamic";

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const db = getDb();
  if (session.role === "client") {
    const [c] = session.clientId != null ? await db.select().from(clients).where(eq(clients.id, session.clientId)) : [];
    redirect(c ? `/app/clients/${c.slug}` : "/login");
  }

  const org = await getOrg(session.orgId);
  const sp = await searchParams;
  const layout = sanitizeLayout(org.layout);
  const range = parseRange(sp, org.timezone, layout.range);
  const filter = parseFilter(sp, org.id);

  const [conns, [lastRun], clientList, srcs, [{ n: manualCount }], [{ n: loginCount }]] = await Promise.all([
    db.select().from(connections).where(eq(connections.orgId, org.id)),
    db.select().from(syncRuns).where(eq(syncRuns.orgId, org.id)).orderBy(desc(syncRuns.startedAt)).limit(1),
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db.selectDistinct({ s: adAccounts.platform }).from(adAccounts).where(eq(adAccounts.orgId, org.id)),
    db.select({ n: count() }).from(manualEntries).where(eq(manualEntries.orgId, org.id)),
    db.select({ n: count() }).from(users).where(and(eq(users.orgId, org.id), eq(users.role, "client"))),
  ]);
  const broken = conns.filter((c) => c.status !== "connected");
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: org.timezone }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = session.name.split(/\s+/)[0];
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: org.timezone }).format(new Date());
  const hasData = conns.length > 0 || manualCount > 0 || srcs.length > 0;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{today}</span>
          <h1>
            {greeting}, <span className="gradient-text">{firstName}</span>
          </h1>
          <p className="muted small">
            Here’s how {org.name}’s clients are performing · {lastRun?.finishedAt ? `last synced ${dateTime(lastRun.finishedAt, org.timezone)}` : "not synced yet"}
          </p>
        </div>
        {hasData && (
          <Modal wide trigger={<button type="button" className="btn secondary"><IconSettings />Customize</button>} title="Customize dashboard" subtitle="Applies to every dashboard in this workspace — overview and client pages.">
            <CustomizePanel initial={layout} action={saveLayout} />
          </Modal>
        )}
      </div>

      {!hasData ? (
        <Onboarding steps={[
          { done: conns.length > 0, title: "Connect an ad platform", body: "Sign in with Meta, Google, TikTok or Snapchat. Every ad account you manage is found automatically.", href: "/app/connections", cta: "Connect" },
          { done: manualCount > 0, title: "Add other spend by hand (optional)", body: "Influencers, LinkedIn, offline media or CRM sales — type them in or upload a CSV.", href: "/app/manual", cta: "Add data" },
          { done: loginCount > 0, title: "Invite your clients", body: "Give each client a login that shows only their own numbers.", href: "/app/team", cta: "Invite" },
        ]} />
      ) : (
        <>
          <FilterBar range={range} presets={RANGE_PRESETS} clients={clientList} sources={SOURCE_ORDER.filter((s) => srcs.some((x) => x.s === s))} />
          {broken.length > 0 && (
            <div className="notice warn" role="status">
              {broken.length === 1 ? "One connection needs" : `${broken.length} connections need`} attention, so some numbers may be out of date.{" "}
              <Link href="/app/connections">Fix it →</Link>
            </div>
          )}
          <Report range={range} filter={filter} currency={org.currency} mode="agency" layout={layout} role={session.role} />
        </>
      )}
    </main>
  );
}

function Onboarding({ steps }: { steps: { done: boolean; title: string; body: string; href: string; cta: string }[] }) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Get set up</h2>
          <div className="sub">Three steps and your dashboard runs itself — data refreshes every day.</div>
        </div>
      </div>
      <div className="card-body checklist">
        {steps.map((s, i) => (
          <div key={s.title} className={`check-item${s.done ? " done" : ""}`}>
            <span className="dot">{s.done ? "✓" : i + 1}</span>
            <div className="body">
              <strong className="what">{s.title}</strong>
              <span className="muted">{s.body}</span>
            </div>
            {!s.done && (
              <Link href={s.href} className={`btn ${i === 0 ? "" : "secondary"} sm`}>
                {s.cta}
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
