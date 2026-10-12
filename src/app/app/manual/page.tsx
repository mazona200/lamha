import { and, asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { IconDownload } from "@/components/icons";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, todayISO } from "@/lib/config";
import { clients, getDb, manualEntries } from "@/lib/db";
import { count, money } from "@/lib/format";
import { CSV_COLUMNS, SUGGESTED_CHANNELS } from "@/lib/manual";
import { addManual, importManualCsv, removeManual } from "../actions";

export const dynamic = "force-dynamic";

export default async function ManualData() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const db = getDb();
  const [clientList, entries] = await Promise.all([
    db.select().from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db.select().from(manualEntries).where(eq(manualEntries.orgId, org.id)).orderBy(desc(manualEntries.startDate), desc(manualEntries.id)).limit(200),
  ]);
  const name = new Map(clientList.map((c) => [c.id, c.name]));
  const today = todayISO(org.timezone);
  const template = `${CSV_COLUMNS.join(",")}\n${today},,Acme,Influencers,October creators,15000,${org.currency},250000,4200,0,35,0,52000\n`;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">Data</span>
          <h1>Manual data</h1>
          <p className="muted small">
            For channels without an integration — influencers, LinkedIn, X, TV, print, events, or sales from your CRM. Entries show up in every report next to synced data.
          </p>
        </div>
      </div>

      {clientList.length === 0 ? (
        <div className="notice warn">
          Add a client first, then you can log data against it. <Link href="/app/team">Add a client →</Link>
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Add an entry</h2>
                <div className="sub">A date range is spread evenly across its days.</div>
              </div>
            </div>
            <div className="card-body">
              <ActionForm action={addManual} className="stack" resetOnSuccess>
                <div className="row">
                  <label className="field" style={{ flex: "1 1 180px" }}>
                    Client
                    <select name="clientId" required defaultValue="">
                      <option value="" disabled>Choose…</option>
                      {clientList.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field" style={{ flex: "1 1 180px" }}>
                    Channel
                    <input name="channel" list="channels" required placeholder="e.g. Influencers" />
                    <datalist id="channels">
                      {SUGGESTED_CHANNELS.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </label>
                </div>
                <label className="field">
                  <span>Campaign <span className="hint">(optional)</span></span>
                  <input name="campaign" placeholder="e.g. October creators" />
                </label>
                <div className="row">
                  <label className="field" style={{ flex: "1 1 140px" }}>
                    From
                    <input name="startDate" type="date" required defaultValue={today} />
                  </label>
                  <label className="field" style={{ flex: "1 1 140px" }}>
                    <span>To <span className="hint">(same day if blank)</span></span>
                    <input name="endDate" type="date" />
                  </label>
                </div>
                <div className="row">
                  <label className="field" style={{ flex: "2 1 160px" }}>
                    Spend
                    <input name="spend" inputMode="decimal" placeholder="0" />
                  </label>
                  <label className="field" style={{ flex: "1 1 100px" }}>
                    Currency
                    <select name="currency" defaultValue={org.currency}>
                      {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                </div>
                <div className="row">
                  {[
                    ["impressions", "Impressions"],
                    ["clicks", "Clicks"],
                    ["leads", "Leads"],
                    ["purchases", "Purchases"],
                    ["messages", "Conversations"],
                    ["revenue", "Revenue"],
                  ].map(([k, l]) => (
                    <label key={k} className="field" style={{ flex: "1 1 110px" }}>
                      {l}
                      <input name={k} inputMode="decimal" placeholder="0" />
                    </label>
                  ))}
                </div>
                <label className="field">
                  <span>Note <span className="hint">(optional, only you see it)</span></span>
                  <input name="note" />
                </label>
                <div>
                  <button className="btn" type="submit">Add entry</button>
                </div>
              </ActionForm>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Import a CSV</h2>
                <div className="sub">Up to 5,000 rows. New client names are created automatically.</div>
              </div>
              <a className="btn secondary sm" download="manual-data-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`}>
                <IconDownload />
                Template
              </a>
            </div>
            <div className="card-body stack">
              <p className="small muted">
                Columns: <code className="copy">{CSV_COLUMNS.join(", ")}</code>. Only <b>date</b>, <b>client</b> and <b>channel</b> are required. Use <b>end_date</b> to spread a row over several days. Dates are YYYY-MM-DD.
              </p>
              <ActionForm action={importManualCsv} className="row" encType="multipart/form-data" resetOnSuccess>
                <input type="file" name="file" accept=".csv,text/csv" required style={{ flex: 1 }} />
                <button className="btn" type="submit">Import</button>
              </ActionForm>
            </div>
          </section>
        </div>
      )}

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Entries</h2>
            <div className="sub">{entries.length === 200 ? "Latest 200" : `${entries.length} total`}</div>
          </div>
        </div>
        {entries.length === 0 ? (
          <div className="empty"><p>No manual entries yet.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Dates</th>
                  <th scope="col">Client</th>
                  <th scope="col">Channel · campaign</th>
                  <th scope="col" className="r">Spend</th>
                  <th scope="col" className="r">Results</th>
                  <th scope="col" className="r">Revenue</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="num">{e.startDate === e.endDate ? e.startDate : `${e.startDate} → ${e.endDate}`}</td>
                    <td>{name.get(e.clientId)}</td>
                    <td>
                      <div className="truncate">{e.channel}{e.campaign !== e.channel ? ` · ${e.campaign}` : ""}</div>
                      {e.note && <div className="cell-sub truncate">{e.note}</div>}
                    </td>
                    <td className="r">{money(e.spend, e.currency)}</td>
                    <td className="r">{count(e.leads + e.purchases + e.messages)}</td>
                    <td className="r">{e.revenue ? money(e.revenue, e.currency) : "–"}</td>
                    <td className="r">
                      <form action={removeManual}>
                        <input type="hidden" name="id" value={e.id} />
                        <button className="btn ghost sm" type="submit" aria-label={`Delete entry ${e.channel} ${e.startDate}`}>Delete</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
