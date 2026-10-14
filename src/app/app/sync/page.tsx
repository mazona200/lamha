import { desc, eq } from "drizzle-orm";
import { SubmitButton } from "@/components/SubmitButton";
import { getOrg, requireAdmin } from "@/lib/auth";
import { getDb, syncRuns, type Platform } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { connectors } from "@/lib/platforms";
import { getLang, getT } from "@/lib/i18n/server";
import { syncNow } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Sync log") };
}
export const maxDuration = 300;

const STATUS = {
  ok: { cls: "badge ok", label: "Complete" },
  running: { cls: "badge", label: "Running" },
  partial: { cls: "badge warn", label: "Partial" },
  failed: { cls: "badge bad", label: "Failed" },
};

export default async function SyncLog() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const runs = await getDb().select().from(syncRuns).where(eq(syncRuns.orgId, org.id)).orderBy(desc(syncRuns.startedAt)).limit(30);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Data")}</span>
          <h1>{t("Sync log")}</h1>
          <p className="muted small">{t("Runs automatically every morning and re-checks the last 30 days, because platforms keep updating recent numbers.")}</p>
        </div>
        <form action={syncNow}>
          <SubmitButton pendingText={t("Syncing… this can take a few minutes")}>{t("Sync now")}</SubmitButton>
        </form>
      </div>
      <section className="card">
        {runs.length === 0 ? (
          <div className="empty"><p>{t("No syncs yet. Connect a platform, then click “Sync now”.")}</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("Started")}</th>
                  <th scope="col">{t("Trigger")}</th>
                  <th scope="col">{t("Status")}</th>
                  <th scope="col">{t("Platforms")}</th>
                  <th scope="col">{t("Problems")}</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const sm = r.summary;
                  return (
                    <tr key={r.id} style={{ verticalAlign: "top" }}>
                      <td>{dateTime(r.startedAt, org.timezone, lang)}</td>
                      <td>{t(r.trigger === "cron" ? "Daily" : r.trigger === "auto" ? "Auto refresh" : "Manual")}</td>
                      <td><span className={STATUS[r.status].cls}>{t(STATUS[r.status].label)}</span></td>
                      <td className="small">
                        {sm && Object.keys(sm.platforms).length
                          ? Object.entries(sm.platforms).map(([p, v]) => (
                              <div key={p}>
                                {t("{platform}: {accounts} accounts, {rows} rows", { platform: t(connectors[p as Platform]?.label ?? p), accounts: v.accounts, rows: v.rows.toLocaleString() })}
                              </div>
                            ))
                          : <span className="subtle">{t("No platforms connected")}</span>}
                      </td>
                      <td className="small" style={{ whiteSpace: "normal", maxWidth: 440 }}>
                        {sm && Object.entries(sm.platforms).filter(([, v]) => v.error).map(([p, v]) => <div key={p}>{t(connectors[p as Platform]?.label ?? p)}: {v.error}</div>)}
                        {sm?.accountErrors.slice(0, 5).map((e, i) => <div key={i}>{e.account}: {e.error}</div>)}
                        {sm && sm.accountErrors.length > 5 && <div>{t("…and {n} more", { n: sm.accountErrors.length - 5 })}</div>}
                        {sm?.skipped ? <div>{t("{n} accounts queued for the next run (time limit)", { n: sm.skipped })}</div> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
