import { and, asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Fragment } from "react";
import { ActionForm } from "@/components/ActionForm";
import { IconDownload } from "@/components/icons";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES, todayISO } from "@/lib/config";
import { clients, getDb, manualEntries } from "@/lib/db";
import { count, money } from "@/lib/format";
import { CSV_COLUMNS, SUGGESTED_CHANNELS } from "@/lib/manual";
import { getT } from "@/lib/i18n/server";
import { addManual, importManualCsv, removeManual } from "../actions";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Manual data") };
}

// Fills {name} slots in a translated sentence with elements (e.g. bold column names).
function rich(text: string, parts: Record<string, React.ReactNode>) {
  return text.split(/(\{\w+\})/).map((seg, i) => {
    const k = seg.match(/^\{(\w+)\}$/)?.[1];
    return k && k in parts ? <Fragment key={i}>{parts[k]}</Fragment> : seg;
  });
}

export default async function ManualData() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const t = await getT();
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
          <span className="eyebrow-line">{t("Data")}</span>
          <h1>{t("Manual data")}</h1>
          <p className="muted small">
            {t("For channels without an integration — influencers, LinkedIn, X, TV, print, events, or sales from your CRM. Entries show up in every report next to synced data.")}
          </p>
        </div>
      </div>

      {clientList.length === 0 ? (
        <div className="notice warn">
          {t("Add a client first, then you can log data against it.")} <Link href="/app/team">{t("Add a client →")}</Link>
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <section className="card">
            <div className="card-head">
              <div>
                <h2>{t("Add an entry")}</h2>
                <div className="sub">{t("A date range is spread evenly across its days.")}</div>
              </div>
            </div>
            <div className="card-body">
              <ActionForm action={addManual} className="stack" resetOnSuccess>
                <div className="row">
                  <label className="field" style={{ flex: "1 1 180px" }}>
                    {t("Client")}
                    <Select name="clientId" required defaultValue="">
                      <option value="" disabled>{t("Choose…")}</option>
                      {clientList.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </Select>
                  </label>
                  <label className="field" style={{ flex: "1 1 180px" }}>
                    {t("Channel")}
                    <input name="channel" list="channels" required placeholder={t("e.g. Influencers")} />
                    <datalist id="channels">
                      {SUGGESTED_CHANNELS.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </label>
                </div>
                <label className="field">
                  <span>{t("Campaign")} <span className="hint">{t("(optional)")}</span></span>
                  <input name="campaign" placeholder={t("e.g. October creators")} />
                </label>
                <div className="row">
                  <label className="field" style={{ flex: "1 1 140px" }}>
                    {t("From")}
                    <input name="startDate" type="date" required defaultValue={today} />
                  </label>
                  <label className="field" style={{ flex: "1 1 140px" }}>
                    <span>{t("To")} <span className="hint">{t("(same day if blank)")}</span></span>
                    <input name="endDate" type="date" />
                  </label>
                </div>
                <div className="row">
                  <label className="field" style={{ flex: "2 1 160px" }}>
                    {t("Spend")}
                    <input name="spend" inputMode="decimal" placeholder="0" />
                  </label>
                  <label className="field" style={{ flex: "1 1 100px" }}>
                    {t("Currency")}
                    <Select name="currency" defaultValue={org.currency}>
                      {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                    </Select>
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
                      {t(l)}
                      <input name={k} inputMode="decimal" placeholder="0" />
                    </label>
                  ))}
                </div>
                <label className="field">
                  <span>{t("Note")} <span className="hint">{t("(optional, only you see it)")}</span></span>
                  <input name="note" />
                </label>
                <div>
                  <button className="btn" type="submit">{t("Add entry")}</button>
                </div>
              </ActionForm>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>{t("Import a CSV")}</h2>
                <div className="sub">{t("Up to 5,000 rows. New client names are created automatically.")}</div>
              </div>
              <a className="btn secondary sm" download="manual-data-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`}>
                <IconDownload />
                {t("Template")}
              </a>
            </div>
            <div className="card-body stack">
              <p className="small muted">
                {t("Columns:")} <code className="copy">{CSV_COLUMNS.join(", ")}</code>. {rich(t("Only {date}, {client} and {channel} are required."), { date: <b>date</b>, client: <b>client</b>, channel: <b>channel</b> })} {rich(t("Use {col} to spread a row over several days."), { col: <b>end_date</b> })} {t("Dates are YYYY-MM-DD.")}
              </p>
              <ActionForm action={importManualCsv} className="row" resetOnSuccess>
                <input type="file" name="file" accept=".csv,text/csv" required style={{ flex: 1 }} />
                <button className="btn" type="submit">{t("Import")}</button>
              </ActionForm>
            </div>
          </section>
        </div>
      )}

      <section className="card">
        <div className="card-head">
          <div>
            <h2>{t("Entries")}</h2>
            <div className="sub">{entries.length === 200 ? t("Latest 200") : t("{n} total", { n: entries.length })}</div>
          </div>
        </div>
        {entries.length === 0 ? (
          <div className="empty"><p>{t("No manual entries yet.")}</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("Dates")}</th>
                  <th scope="col">{t("Client")}</th>
                  <th scope="col">{t("Channel · campaign")}</th>
                  <th scope="col" className="r">{t("Spend")}</th>
                  <th scope="col" className="r">{t("Results")}</th>
                  <th scope="col" className="r">{t("Revenue")}</th>
                  <th scope="col"><span className="sr-only">{t("Actions")}</span></th>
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
                        <button className="btn ghost sm" type="submit" aria-label={t("Delete entry {channel} {date}", { channel: e.channel, date: e.startDate })}>{t("Delete")}</button>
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
