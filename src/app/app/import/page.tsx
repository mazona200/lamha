import { asc, count, eq, max } from "drizzle-orm";
import Link from "next/link";
import { ImportWizard } from "@/components/ImportWizard";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, todayISO } from "@/lib/config";
import { adAccounts, clients, getDb, MARKETPLACES } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { MARKET_LABEL } from "@/lib/marketplace";
import { SourceIcon } from "@/lib/sources";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Delivery reports") };
}

const ABOUT = {
  talabat: "Sponsored listings and promotions from the Talabat advertiser portal.",
  hungerstation: "Campaign reports from the HungerStation vendor and ads portal.",
  noonminutes: "Noon Minutes ads and sales reports from noon’s partner portal.",
} as const;

export default async function ImportPage() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const db = getDb();
  const [clientList, stats] = await Promise.all([
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db
      .select({ platform: adAccounts.platform, n: count(), last: max(adAccounts.lastSyncedAt) })
      .from(adAccounts)
      .where(eq(adAccounts.orgId, org.id))
      .groupBy(adAccounts.platform),
  ]);
  const live = stats.filter((r) => (MARKETPLACES as readonly string[]).includes(r.platform));

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Data")}</span>
          <h1>{t("Delivery reports")}</h1>
          <p className="muted small">
            {t("Talabat, HungerStation and Noon Minutes don’t offer a live connection, so you bring their reports in. Columns are recognised automatically, and re-importing the same dates replaces them.")}
          </p>
        </div>
        {live.length > 0 && (
          <Link className="btn secondary" href="/app/delivery">{t("Delivery view")}</Link>
        )}
      </div>

      <div className="platforms">
        {MARKETPLACES.map((m) => {
          const row = live.find((r) => r.platform === m);
          return (
            <section key={m} className="card platform">
              <div className="meta-line">
                <SourceIcon s={m} tile size={40} />
                <div style={{ flex: 1 }}>
                  <h2>{MARKET_LABEL[m]}</h2>
                  <div className="small muted">{t(ABOUT[m])}</div>
                </div>
              </div>
              <div className="small muted">
                {row ? `${t("{n} ad accounts", { n: row.n })} · ${row.last ? t("updated {time}", { time: dateTime(row.last, org.timezone, lang) }) : ""}` : t("Nothing imported yet")}
              </div>
            </section>
          );
        })}
      </div>

      {clientList.length === 0 ? (
        <div className="notice warn">
          {t("Add a client first, then you can log data against it.")} <Link href="/app/team">{t("Add a client →")}</Link>
        </div>
      ) : (
        <ImportWizard clients={clientList} currencies={[...CURRENCIES]} defaultCurrency={org.currency} today={todayISO(org.timezone)} />
      )}
    </main>
  );
}
