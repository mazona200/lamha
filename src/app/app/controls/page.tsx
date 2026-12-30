import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { ActionHistory, CampaignControls, ControlsNotice, type CampaignControlRow } from "@/components/ControlsView";
import { FilterBar } from "@/components/FilterBar";
import { getOrg, requireAdmin } from "@/lib/auth";
import { controlState, liveStatuses, recentActions } from "@/lib/controls";
import { clients, getDb } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { ACTIONS_ENABLED } from "@/lib/platforms/meta";
import { campaigns, parseFilter, parseRange, RANGE_PRESETS } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Controls") };
}

const LIMIT = 50;

// Pause or resume Meta campaigns without leaving the dashboard. Every change
// asks first and is logged; the status shown is read live from Meta.
export default async function Controls({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireAdmin();
  if (!ACTIONS_ENABLED) redirect("/app");
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const sp = await searchParams;
  const db = getDb();
  const range = parseRange(sp, org.timezone, "7d", lang);
  const filter = { ...parseFilter(sp, org.id), sources: ["meta" as const] };
  const clientList = await db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name));
  const names = new Map(clientList.map((c) => [c.id, c.name]));

  const state = await controlState(org.id).catch(() => "off" as const);
  const [camps, history] = await Promise.all([
    campaigns(range.from, range.to, filter, LIMIT),
    recentActions(org.id).catch(() => []),
  ]);
  const live = state === "ready" ? await liveStatuses(org.id, "campaign", camps.map((c) => ({ id: c.campaignId, accountId: c.accountId }))) : new Map<string, string>();
  const rows: CampaignControlRow[] = camps.map((c) => ({
    accountId: c.accountId,
    campaignId: c.campaignId,
    name: c.campaignName,
    clientName: c.clientId != null ? names.get(c.clientId) ?? "–" : t("Unassigned accounts"),
    spend: c.spend,
    conversions: c.conversions,
    revenue: c.revenue,
    status: live.get(c.campaignId),
  }));
  // A pause can be undone while it is still the latest change to that campaign or ad.
  const latest = new Map<string, number>();
  for (const a of history) if (!latest.has(`${a.accountId}|${a.kind}|${a.targetId}`)) latest.set(`${a.accountId}|${a.kind}|${a.targetId}`, a.id);
  const undoable = new Set(state === "ready" ? history.filter((a) => a.action === "pause" && a.status === "done" && latest.get(`${a.accountId}|${a.kind}|${a.targetId}`) === a.id).map((a) => a.id) : []);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <h1>{t("Controls")}</h1>
          <p className="muted small">{t("Pause or resume Meta campaigns without leaving Pace. Each change asks first and is logged under your name.")}</p>
        </div>
      </div>
      <ControlsNotice state={state} t={t} />
      <FilterBar range={range} presets={RANGE_PRESETS} clients={clientList} sources={["meta"]} />
      <CampaignControls rows={rows} state={state} currency={org.currency} t={t} />
      {camps.length >= LIMIT && <p className="muted small">{t("Showing the {n} campaigns with the most spend. Filter by client to see others.", { n: LIMIT })}</p>}
      <ActionHistory items={history} undoable={undoable} timeZone={org.timezone} lang={lang} t={t} />
    </main>
  );
}
