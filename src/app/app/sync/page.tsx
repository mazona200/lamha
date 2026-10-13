import { desc, eq } from "drizzle-orm";
import { SubmitButton } from "@/components/SubmitButton";
import { getOrg, requireAdmin } from "@/lib/auth";
import { getDb, syncRuns, type Platform } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { connectors } from "@/lib/platforms";
import { syncNow } from "../actions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const STATUS = {
  ok: <span className="badge ok">Complete</span>,
  running: <span className="badge">Running</span>,
  partial: <span className="badge warn">Partial</span>,
  failed: <span className="badge bad">Failed</span>,
};

export default async function SyncLog() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const runs = await getDb().select().from(syncRuns).where(eq(syncRuns.orgId, org.id)).orderBy(desc(syncRuns.startedAt)).limit(30);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">Data</span>
          <h1>Sync log</h1>
          <p className="muted small">Runs automatically every morning and re-checks the last 30 days, because platforms keep updating recent numbers.</p>
        </div>
        <form action={syncNow}>
          <SubmitButton pendingText="Syncing… this can take a few minutes">Sync now</SubmitButton>
        </form>
      </div>
      <section className="card">
        {runs.length === 0 ? (
          <div className="empty"><p>No syncs yet. Connect a platform, then click “Sync now”.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Started</th>
                  <th scope="col">Trigger</th>
                  <th scope="col">Status</th>
                  <th scope="col">Platforms</th>
                  <th scope="col">Problems</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const sm = r.summary;
                  return (
                    <tr key={r.id} style={{ verticalAlign: "top" }}>
                      <td>{dateTime(r.startedAt, org.timezone)}</td>
                      <td>{r.trigger === "cron" ? "Daily" : r.trigger === "auto" ? "Auto refresh" : "Manual"}</td>
                      <td>{STATUS[r.status]}</td>
                      <td className="small">
                        {sm && Object.keys(sm.platforms).length
                          ? Object.entries(sm.platforms).map(([p, v]) => (
                              <div key={p}>
                                {connectors[p as Platform]?.label ?? p}: {v.accounts} accounts, {v.rows.toLocaleString()} rows
                              </div>
                            ))
                          : <span className="subtle">No platforms connected</span>}
                      </td>
                      <td className="small" style={{ whiteSpace: "normal", maxWidth: 440 }}>
                        {sm && Object.entries(sm.platforms).filter(([, v]) => v.error).map(([p, v]) => <div key={p}>{connectors[p as Platform]?.label ?? p}: {v.error}</div>)}
                        {sm?.accountErrors.slice(0, 5).map((e, i) => <div key={i}>{e.account}: {e.error}</div>)}
                        {sm && sm.accountErrors.length > 5 && <div>…and {sm.accountErrors.length - 5} more</div>}
                        {sm?.skipped ? <div>{sm.skipped} accounts queued for the next run (time limit)</div> : null}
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
