import { desc } from "drizzle-orm";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import { getDb, syncRuns } from "@/lib/db";
import { connectors } from "@/lib/platforms";
import { syncNow } from "../actions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const fmt = (d: Date | null) =>
  d?.toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }) ?? "—";

export default async function SyncLog() {
  await requireAdmin();
  const runs = await getDb().select().from(syncRuns).orderBy(desc(syncRuns.startedAt)).limit(30);

  return (
    <main>
      <div className="page-head">
        <div>
          <h1>Sync log</h1>
          <p className="muted">Runs automatically every day at 6–7am Cairo time and re-checks the last 30 days.</p>
        </div>
        <form action={syncNow}>
          <SubmitButton pendingText="Syncing… (up to a few minutes)">Sync now</SubmitButton>
        </form>
      </div>
      <section className="card">
        {runs.length === 0 ? (
          <p className="muted">No syncs yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Trigger</th>
                  <th>Status</th>
                  <th>Platforms</th>
                  <th>Problems</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const s = r.summary;
                  const status =
                    r.status === "ok" ? <span className="status ok">OK</span>
                    : r.status === "running" ? <span className="status">Running</span>
                    : r.status === "partial" ? <span className="status warn">Partial</span>
                    : <span className="status bad">Failed</span>;
                  return (
                    <tr key={r.id} style={{ verticalAlign: "top" }}>
                      <td>{fmt(r.startedAt)}</td>
                      <td>{r.trigger === "cron" ? "Daily" : "Manual"}</td>
                      <td>{status}</td>
                      <td className="small">
                        {s && Object.keys(s.platforms).length
                          ? Object.entries(s.platforms).map(([p, v]) => (
                              <div key={p}>
                                {connectors[p as keyof typeof connectors]?.label ?? p}: {v.accounts} accounts, {v.rows} rows
                              </div>
                            ))
                          : "No platforms connected"}
                      </td>
                      <td className="small" style={{ whiteSpace: "normal", maxWidth: 420 }}>
                        {s && Object.entries(s.platforms).filter(([, v]) => v.error).map(([p, v]) => <div key={p}>{p}: {v.error}</div>)}
                        {s?.accountErrors.slice(0, 5).map((e, i) => <div key={i}>{e.account}: {e.error}</div>)}
                        {s && s.accountErrors.length > 5 && <div>…and {s.accountErrors.length - 5} more</div>}
                        {s?.skipped ? <div>{s.skipped} accounts left for the next run (time limit)</div> : null}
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
