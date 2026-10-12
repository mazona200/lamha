import { asc, eq, sql } from "drizzle-orm";
import { ActionForm } from "@/components/ActionForm";
import { IconPlus } from "@/components/icons";
import { Modal, Tabs } from "@/components/Tabs";
import { requireAdmin } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { SOURCE_COLOR, SOURCE_LABEL, SOURCE_ORDER, SourceChip } from "@/lib/sources";
import { RESULT_TYPES } from "@/lib/layout";
import { assignAccount, createClient, createLogin, deleteClient, deleteLogin, resetPassword, updateClient } from "../actions";

export const dynamic = "force-dynamic";

const ROLE = { owner: { label: "Owner", cls: "accent" }, admin: { label: "Team", cls: "" }, client: { label: "Client", cls: "ok" } } as const;
const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export default async function Team() {
  const session = await requireAdmin();
  const db = getDb();
  const [clientRows, accounts, logins] = await Promise.all([
    db.select().from(clients).where(eq(clients.orgId, session.orgId)).orderBy(asc(clients.name)),
    db.select().from(adAccounts).where(eq(adAccounts.orgId, session.orgId)).orderBy(sql`${adAccounts.clientId} is not null`, asc(adAccounts.name)),
    db.select().from(users).where(eq(users.orgId, session.orgId)).orderBy(asc(users.role), asc(users.email)),
  ]);
  const clientName = new Map(clientRows.map((c) => [c.id, c.name]));
  const unassigned = accounts.filter((a) => a.clientId == null).length;
  const team = logins.filter((u) => u.role !== "client").length;

  const inviteForm = (
    <ActionForm action={createLogin} className="stack" resetOnSuccess>
      <label className="field">
        Email
        <input name="email" type="email" required autoFocus />
      </label>
      <label className="field">
        Name
        <input name="name" />
      </label>
      <div className="row">
        <label className="field" style={{ flex: "1 1 180px" }}>
          Access
          <select name="role" defaultValue="client">
            <option value="client">Client — one client only</option>
            <option value="admin">Team member — everything</option>
          </select>
        </label>
        <label className="field" style={{ flex: "1 1 160px" }}>
          <span>Client <span className="hint">(for client access)</span></span>
          <select name="clientId" defaultValue="">
            <option value="">—</option>
            {clientRows.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <button className="btn" type="submit">Create login</button>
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
                <div className="name">{u.name}{u.id === session.userId && <span className="subtle small"> (you)</span>}</div>
                <div className="email">{u.email}</div>
              </div>
            </div>
            <div className="between">
              <span className={`badge ${r.cls}`}>{r.label}{u.role === "client" ? ` · ${clientName.get(u.clientId ?? -1) ?? "—"}` : ""}</span>
            </div>
            {u.id !== session.userId && (
              <div className="actions">
                <ActionForm action={resetPassword}>
                  <input type="hidden" name="id" value={u.id} />
                  <button className="btn secondary sm" type="submit">Reset password</button>
                </ActionForm>
                {u.role !== "owner" && (
                  <form action={deleteLogin}>
                    <input type="hidden" name="id" value={u.id} />
                    <button className="btn danger sm" type="submit">Remove</button>
                  </form>
                )}
              </div>
            )}
          </article>
        );
      })}
      {logins.every((u) => u.role !== "client") && (
        <article className="card person" style={{ borderStyle: "dashed", background: "transparent", alignContent: "center", justifyItems: "start" }}>
          <div className="name">Give a client their own login</div>
          <p className="small muted">They’ll see a live dashboard with only their numbers — in your brand.</p>
          <Modal trigger={<button type="button" className="btn sm"><IconPlus />Invite a client</button>} title="Invite someone" subtitle="Team members see every client. Client logins see only their own dashboard.">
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
                  {mine.length} ad account{mine.length === 1 ? "" : "s"} · {viewers} login{viewers === 1 ? "" : "s"}
                </div>
              </div>
            </div>
            <div className="chips">
              {srcs.length ? srcs.map((s) => <SourceChip key={s} s={s} />) : <span className="small subtle">No ad accounts yet</span>}
            </div>
            <div className="actions">
              <a className="btn secondary sm" href={`/app/clients/${c.slug}`}>Open dashboard</a>
              <Modal trigger={<button type="button" className="btn ghost sm">Edit</button>} title={`Edit ${c.name}`} subtitle="Match keywords help new ad accounts find this client automatically.">
                <div className="stack">
                  <form action={updateClient} className="stack">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="field">
                      Name
                      <input name="name" defaultValue={c.name} required />
                    </label>
                    <label className="field">
                      <span>Other names in their ad accounts <span className="hint">(comma-separated)</span></span>
                      <input name="keywords" defaultValue={c.matchKeywords} />
                    </label>
                    <label className="field">
                      <span>A “result” for this client is <span className="hint">(drives cost per result)</span></span>
                      <select name="resultType" defaultValue={c.resultType}>
                        {RESULT_TYPES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                      </select>
                    </label>
                    <div>
                      <button className="btn" type="submit">Save</button>
                    </div>
                  </form>
                  <form action={deleteClient} style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="btn danger sm" type="submit">Delete client</button>
                    <p className="small subtle" style={{ marginTop: 6 }}>Its ad accounts become unassigned (numbers are kept); its client logins are removed.</p>
                  </form>
                </div>
              </Modal>
            </div>
          </article>
        );
      })}
      {!clientRows.length && <div className="card empty"><p>No clients yet. They’re created automatically when synced accounts start spending, or add one now.</p></div>}
    </div>
  );

  const accountTable = (
    <section className="card">
      {accounts.length === 0 ? (
        <div className="empty"><p>Ad accounts appear here after you connect a platform.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Source</th>
                <th scope="col">Currency</th>
                <th scope="col">Client</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className="row" style={{ gap: 10, alignItems: "center", flexWrap: "nowrap" }}>
                      <span className="dots"><i style={{ background: SOURCE_COLOR[a.platform] }} /></span>
                      <div>
                        <div>{a.name}</div>
                        <div className="cell-sub">{SOURCE_LABEL[a.platform]} · {a.externalId}</div>
                      </div>
                    </div>
                  </td>
                  <td><SourceChip s={a.platform} /></td>
                  <td>{a.currency}</td>
                  <td>
                    <form action={assignAccount} className="row" style={{ gap: 6, flexWrap: "nowrap", alignItems: "center" }}>
                      <input type="hidden" name="accountId" value={a.id} />
                      <select name="clientId" defaultValue={a.clientId ?? ""} aria-label={`Client for ${a.name}`}>
                        <option value="">— Needs a client —</option>
                        {clientRows.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <button className="btn secondary sm" type="submit">Save</button>
                    </form>
                  </td>
                  <td>
                    {a.clientId == null ? <span className="badge warn">Unassigned</span> : a.lastError ? <span className="badge bad" title={a.lastError}>Error</span> : a.lastSyncedAt ? <span className="badge ok">Live</span> : <span className="badge">Waiting</span>}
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
          <span className="eyebrow-line">Workspace</span>
          <h1>Team &amp; clients</h1>
          <p className="muted small">
            {team} team member{team === 1 ? "" : "s"} · {logins.length - team} client login{logins.length - team === 1 ? "" : "s"} · {clientRows.length} clients · {accounts.length} ad accounts
            {unassigned ? <> · <span style={{ color: "var(--warn)" }}>{unassigned} need a client</span></> : null}
          </p>
        </div>
        <div className="row">
          <Modal trigger={<button type="button" className="btn secondary"><IconPlus />Add client</button>} title="Add a client" subtitle="New ad accounts whose names match are assigned to it automatically.">
            <form action={createClient} className="stack">
              <label className="field">
                Client name
                <input name="name" required autoFocus />
              </label>
              <label className="field">
                <span>Other names in their ad accounts <span className="hint">(optional, comma-separated)</span></span>
                <input name="keywords" placeholder="e.g. brand ksa, brandstore" />
              </label>
              <div>
                <button className="btn" type="submit">Add client</button>
              </div>
            </form>
          </Modal>
          <Modal trigger={<button type="button" className="btn"><IconPlus />Invite someone</button>} title="Invite someone" subtitle="Team members see every client. Client logins see only their own dashboard.">
            {inviteForm}
          </Modal>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: "people", label: "People", count: logins.length, content: people },
          { id: "clients", label: "Clients", count: clientRows.length, content: clientCards },
          { id: "accounts", label: "Ad accounts", count: accounts.length, content: accountTable },
        ]}
      />
    </main>
  );
}
