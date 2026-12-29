import { asc, count, eq, sql } from "drizzle-orm";
import { ActionForm } from "@/components/ActionForm";
import { IconPlus } from "@/components/icons";
import { Modal, Tabs } from "@/components/Tabs";
import { canManageLogin, requireAdmin } from "@/lib/auth";
import { adAccounts, approvals, catches, clients, getDb, manualEntries, notes, stores, users } from "@/lib/db";
import { SOURCE_LABEL, SOURCE_ORDER, SourceChip, SourceIcon } from "@/lib/sources";
import { RESULT_TYPES } from "@/lib/layout";
import { getT } from "@/lib/i18n/server";
import { assignAccount, createClient, createLogin, deleteClient, deleteLogin, resetPassword, updateClient } from "../actions";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Team & client logins") };
}

const ROLE = { owner: { label: "Owner", cls: "accent" }, admin: { label: "Team", cls: "" }, client: { label: "Client", cls: "ok" } } as const;
const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export default async function Team() {
  const session = await requireAdmin();
  const t = await getT();
  const db = getDb();
  const [clientRows, accounts, logins] = await Promise.all([
    db.select().from(clients).where(eq(clients.orgId, session.orgId)).orderBy(asc(clients.name)),
    db.select().from(adAccounts).where(eq(adAccounts.orgId, session.orgId)).orderBy(sql`${adAccounts.clientId} is not null`, asc(adAccounts.name)),
    db.select().from(users).where(eq(users.orgId, session.orgId)).orderBy(asc(users.role), asc(users.email)),
  ]);
  // What deleting each client would erase, so the confirmation can say so.
  const lost = await Promise.all(
    (
      [
        [stores, "Store connections and their sales: {n}"],
        [manualEntries, "Numbers added by hand: {n}"],
        [notes, "Notes: {n}"],
        [approvals, "Approvals: {n}"],
        [catches, "Caught issues: {n}"],
      ] as const
    ).map(async ([table, label]) => {
      const rows = await db.select({ id: table.clientId, n: count() }).from(table).innerJoin(clients, eq(clients.id, table.clientId)).where(eq(clients.orgId, session.orgId)).groupBy(table.clientId);
      return { label, n: new Map(rows.map((r) => [r.id, r.n])) };
    }),
  );
  const clientName = new Map(clientRows.map((c) => [c.id, c.name]));
  const unassigned = accounts.filter((a) => a.clientId == null).length;
  const team = logins.filter((u) => u.role !== "client").length;

  const inviteForm = (
    <ActionForm action={createLogin} className="stack" resetOnSuccess>
      <label className="field">
        {t("Email")}
        <input name="email" type="email" required autoFocus />
      </label>
      <label className="field">
        {t("Name")}
        <input name="name" />
      </label>
      <div className="row">
        <label className="field" style={{ flex: "1 1 180px" }}>
          {t("Access")}
          <Select name="role" defaultValue="client">
            <option value="client">{t("Client — one client only")}</option>
            <option value="admin">{t("Team member — everything")}</option>
          </Select>
        </label>
        <label className="field" style={{ flex: "1 1 160px" }}>
          <span>{t("Client")} <span className="hint">{t("(for client access)")}</span></span>
          <Select name="clientId" defaultValue="">
            <option value="">—</option>
            {clientRows.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </label>
      </div>
      <div>
        <button className="btn" type="submit">{t("Create login")}</button>
      </div>
    </ActionForm>
  );

  const people = (
    <div className="people">
      {logins.map((u) => {
        const r = ROLE[u.role];
        return (
          <article key={u.id} className="card person">
            <div className="head">
              <span className="avatar lg" aria-hidden>{initials(u.name || u.email)}</span>
              <div>
                <div className="name">{u.name}{u.id === session.userId && <span className="subtle small"> {t("(you)")}</span>}</div>
                <div className="email">{u.email}</div>
              </div>
            </div>
            <div className="between">
              <span className={`badge ${r.cls}`}>{t(r.label)}{u.role === "client" ? ` · ${clientName.get(u.clientId ?? -1) ?? "—"}` : ""}</span>
            </div>
            {u.id !== session.userId && canManageLogin(session, u) && (
              <div className="actions">
                <ActionForm action={resetPassword}>
                  <input type="hidden" name="id" value={u.id} />
                  <button className="btn secondary sm" type="submit">{t("Reset password")}</button>
                </ActionForm>
                {u.role !== "owner" && (
                  <form action={deleteLogin}>
                    <input type="hidden" name="id" value={u.id} />
                    <button className="btn danger sm" type="submit">{t("Remove")}</button>
                  </form>
                )}
              </div>
            )}
          </article>
        );
      })}
      {logins.every((u) => u.role !== "client") && (
        <article className="card person" style={{ borderStyle: "dashed", background: "transparent", alignContent: "center", justifyItems: "start" }}>
          <div className="name">{t("Give a client their own login")}</div>
          <p className="small muted">{t("They’ll see a live dashboard with only their numbers — in your brand.")}</p>
          <Modal trigger={<button type="button" className="btn sm"><IconPlus />{t("Invite a client")}</button>} title={t("Invite someone")} subtitle={t("Team members see every client. Client logins see only their own dashboard.")}>
            {inviteForm}
          </Modal>
        </article>
      )}
    </div>
  );

  const clientCards = (
    <div className="people">
      {clientRows.map((c) => {
        const mine = accounts.filter((a) => a.clientId === c.id);
        const srcs = SOURCE_ORDER.filter((s) => mine.some((a) => a.platform === s));
        const viewers = logins.filter((u) => u.clientId === c.id).length;
        return (
          <article key={c.id} className="card person">
            <div className="head">
              <span className="avatar lg" aria-hidden>{initials(c.name)}</span>
              <div>
                <div className="name">{c.name}</div>
                <div className="email">
                  {mine.length === 1 ? t("1 ad account") : t("{n} ad accounts", { n: mine.length })} · {viewers === 1 ? t("1 login") : t("{n} logins", { n: viewers })}
                </div>
              </div>
            </div>
            <div className="chips">
              {srcs.length ? srcs.map((s) => <SourceChip key={s} s={s} t={t} />) : <span className="small subtle">{t("No ad accounts yet")}</span>}
            </div>
            <div className="actions">
              <a className="btn secondary sm" href={`/app/clients/${c.slug}`}>{t("Open dashboard")}</a>
              <Modal trigger={<button type="button" className="btn ghost sm">{t("Edit")}</button>} title={t("Edit {name}", { name: c.name })} subtitle={t("Match keywords help new ad accounts find this client automatically.")}>
                <div className="stack">
                  <form action={updateClient} className="stack">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="field">
                      {t("Name")}
                      <input name="name" defaultValue={c.name} required />
                    </label>
                    <label className="field">
                      <span>{t("Other names in their ad accounts")} <span className="hint">{t("(comma-separated)")}</span></span>
                      <input name="keywords" defaultValue={c.matchKeywords} />
                    </label>
                    <label className="field">
                      <span>{t("A “result” for this client is")} <span className="hint">{t("(drives cost per result)")}</span></span>
                      <Select name="resultType" defaultValue={c.resultType}>
                        {RESULT_TYPES.map((r) => <option key={r.key} value={r.key}>{t(r.label)}</option>)}
                      </Select>
                    </label>
                    <div>
                      <button className="btn" type="submit">{t("Save")}</button>
                    </div>
                  </form>
                  <details style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                    <summary className="small" style={{ cursor: "pointer", color: "var(--bad)" }}>{t("Delete client")}</summary>
                    <div className="stack" style={{ gap: 10, marginTop: 10 }}>
                      <div className="small muted">
                        {t("This permanently deletes:")}
                        <ul style={{ margin: "4px 0 0", paddingInlineStart: 18 }}>
                          <li>{t("Client logins: {n}", { n: viewers })}</li>
                          {lost.filter((l) => l.n.get(c.id)).map((l) => <li key={l.label}>{t(l.label, { n: l.n.get(c.id)! })}</li>)}
                        </ul>
                      </div>
                      <p className="small subtle" style={{ margin: 0 }}>{t("Ad accounts, their numbers and invoices are kept, without a client.")}</p>
                      <ActionForm action={deleteClient} className="stack">
                        <input type="hidden" name="id" value={c.id} />
                        <label className="field">
                          <span>{t("Type {name} to confirm", { name: c.name })}</span>
                          <input name="confirm" autoComplete="off" required />
                        </label>
                        <div><button className="btn danger sm" type="submit">{t("Delete client")}</button></div>
                      </ActionForm>
                    </div>
                  </details>
                </div>
              </Modal>
            </div>
          </article>
        );
      })}
      {!clientRows.length && <div className="card empty"><p>{t("No clients yet. They’re created automatically when synced accounts start spending, or add one now.")}</p></div>}
    </div>
  );

  const accountTable = (
    <section className="card">
      {accounts.length === 0 ? (
        <div className="empty"><p>{t("Ad accounts appear here after you connect a platform.")}</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{t("Account")}</th>
                <th scope="col">{t("Source")}</th>
                <th scope="col">{t("Currency")}</th>
                <th scope="col">{t("Client")}</th>
                <th scope="col">{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className="row" style={{ gap: 10, alignItems: "center", flexWrap: "nowrap" }}>
                      <SourceIcon s={a.platform} size={16} />
                      <div>
                        <div>{a.name}</div>
                        <div className="cell-sub">{t(SOURCE_LABEL[a.platform])} · {a.externalId}</div>
                      </div>
                    </div>
                  </td>
                  <td><SourceChip s={a.platform} t={t} /></td>
                  <td>{a.currency}</td>
                  <td>
                    <form action={assignAccount} className="row" style={{ gap: 6, flexWrap: "nowrap", alignItems: "center" }}>
                      <input type="hidden" name="accountId" value={a.id} />
                      <Select name="clientId" defaultValue={a.clientId ?? ""} aria-label={t("Client for {account}", { account: a.name })}>
                        <option value="">{t("— Needs a client —")}</option>
                        {clientRows.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </Select>
                      <button className="btn secondary sm" type="submit">{t("Save")}</button>
                    </form>
                  </td>
                  <td>
                    {a.clientId == null ? <span className="badge warn">{t("Unassigned")}</span> : a.lastError ? <span className="badge bad" title={a.lastError}>{t("Error")}</span> : a.lastSyncedAt ? <span className="badge ok">{t("Live")}</span> : <span className="badge">{t("Waiting")}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Workspace")}</span>
          <h1>{t("Team & clients")}</h1>
          <p className="muted small">
            {team === 1 ? t("1 team member") : t("{n} team members", { n: team })} · {logins.length - team === 1 ? t("1 client login") : t("{n} client logins", { n: logins.length - team })} · {t("{n} clients", { n: clientRows.length })} · {t("{n} ad accounts", { n: accounts.length })}
            {unassigned ? <> · <span style={{ color: "var(--warn)" }}>{t("{n} need a client", { n: unassigned })}</span></> : null}
          </p>
        </div>
        <div className="row">
          <Modal trigger={<button type="button" className="btn secondary"><IconPlus />{t("Add client")}</button>} title={t("Add a client")} subtitle={t("New ad accounts whose names match are assigned to it automatically.")}>
            <form action={createClient} className="stack">
              <label className="field">
                {t("Client name")}
                <input name="name" required autoFocus />
              </label>
              <label className="field">
                <span>{t("Other names in their ad accounts")} <span className="hint">{t("(optional, comma-separated)")}</span></span>
                <input name="keywords" placeholder={t("e.g. brand ksa, brandstore")} />
              </label>
              <div>
                <button className="btn" type="submit">{t("Add client")}</button>
              </div>
            </form>
          </Modal>
          <Modal trigger={<button type="button" className="btn"><IconPlus />{t("Invite someone")}</button>} title={t("Invite someone")} subtitle={t("Team members see every client. Client logins see only their own dashboard.")}>
            {inviteForm}
          </Modal>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: "people", label: t("People"), count: logins.length, content: people },
          { id: "clients", label: t("Clients"), count: clientRows.length, content: clientCards },
          { id: "accounts", label: t("Ad accounts"), count: accounts.length, content: accountTable },
        ]}
      />
    </main>
  );
}
