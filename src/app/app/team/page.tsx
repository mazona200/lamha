import { asc, eq, sql } from "drizzle-orm";
import { ActionForm } from "@/components/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { SourceChip } from "@/lib/sources";
import { assignAccount, createClient, createLogin, deleteClient, deleteLogin, resetPassword, updateClient } from "../actions";

export const dynamic = "force-dynamic";

const ROLE_LABEL = { owner: "Owner", admin: "Team member", client: "Client" } as const;

export default async function Team() {
  const session = await requireAdmin();
  const db = getDb();
  const [clientRows, accounts, logins] = await Promise.all([
    db.select().from(clients).where(eq(clients.orgId, session.orgId)).orderBy(asc(clients.name)),
    db
      .select()
      .from(adAccounts)
      .where(eq(adAccounts.orgId, session.orgId))
      .orderBy(sql`${adAccounts.clientId} is not null`, asc(adAccounts.name)),
    db.select().from(users).where(eq(users.orgId, session.orgId)).orderBy(asc(users.role), asc(users.email)),
  ]);
  const clientName = new Map(clientRows.map((c) => [c.id, c.name]));
  const unassigned = accounts.filter((a) => a.clientId == null).length;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <h1>Team &amp; client logins</h1>
          <p className="muted small">
            New ad accounts are matched to clients by name. Accounts that start spending with no match get a client created for them — rename or reassign below.
          </p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Logins</h2>
            <div className="sub">Team members see every client. Client logins see only their own dashboard.</div>
          </div>
        </div>
        <div className="card-body">
          <ActionForm action={createLogin} resetOnSuccess>
            <label className="field" style={{ flex: "2 1 200px" }}>
              Email
              <input name="email" type="email" required />
            </label>
            <label className="field" style={{ flex: "1 1 150px" }}>
              Name
              <input name="name" />
            </label>
            <label className="field" style={{ flex: "1 1 170px" }}>
              Access
              <select name="role" defaultValue="client">
                <option value="client">Client — one client only</option>
                <option value="admin">Team member — everything</option>
              </select>
            </label>
            <label className="field" style={{ flex: "1 1 160px" }}>
              Client
              <select name="clientId" defaultValue="">
                <option value="">—</option>
                {clientRows.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">Create login</button>
          </ActionForm>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Access</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {logins.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div>{u.name}</div>
                    <div className="cell-sub">{u.email}</div>
                  </td>
                  <td>
                    <span className="badge plain">{ROLE_LABEL[u.role]}</span>
                    {u.role === "client" && <span className="muted small"> · {clientName.get(u.clientId ?? -1) ?? "—"}</span>}
                  </td>
                  <td className="r">
                    <div className="row" style={{ gap: 6, justifyContent: "flex-end", alignItems: "center" }}>
                      {u.id !== session.userId && (
                        <ActionForm action={resetPassword}>
                          <input type="hidden" name="id" value={u.id} />
                          <button className="btn secondary sm" type="submit">Reset password</button>
                        </ActionForm>
                      )}
                      {u.id !== session.userId && u.role !== "owner" && (
                        <form action={deleteLogin}>
                          <input type="hidden" name="id" value={u.id} />
                          <button className="btn danger sm" type="submit">Remove</button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Clients</h2>
            <div className="sub">Match keywords help new ad accounts find the right client automatically.</div>
          </div>
        </div>
        <div className="card-body">
          <form action={createClient} className="row">
            <label className="field" style={{ flex: "1 1 200px" }}>
              New client
              <input name="name" required placeholder="Client name" />
            </label>
            <label className="field" style={{ flex: "2 1 260px" }}>
              <span>Other names in their ad accounts <span className="hint">(comma-separated)</span></span>
              <input name="keywords" placeholder="e.g. brand ksa, brandstore" />
            </label>
            <button className="btn" type="submit">Add client</button>
          </form>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Match keywords</th>
                <th scope="col">Sources</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {clientRows.map((c) => {
                const formId = `client-${c.id}`;
                const mine = accounts.filter((a) => a.clientId === c.id);
                return (
                  <tr key={c.id}>
                    <td><input form={formId} name="name" defaultValue={c.name} aria-label="Client name" /></td>
                    <td><input form={formId} name="keywords" defaultValue={c.matchKeywords} aria-label="Match keywords" style={{ width: "100%", minWidth: 180 }} /></td>
                    <td>
                      <span className="chips">
                        {[...new Set(mine.map((a) => a.platform))].map((p) => <SourceChip key={p} s={p} />)}
                        {!mine.length && <span className="subtle small">No accounts</span>}
                      </span>
                    </td>
                    <td className="r">
                      <span className="row" style={{ gap: 6, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                        <form id={formId} action={updateClient}>
                          <input type="hidden" name="id" value={c.id} />
                          <button className="btn secondary sm" type="submit">Save</button>
                        </form>
                        <a className="btn ghost sm" href={`/app/clients/${c.slug}`}>Open</a>
                        <form action={deleteClient}>
                          <input type="hidden" name="id" value={c.id} />
                          <button className="btn danger sm" type="submit">Delete</button>
                        </form>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Ad accounts</h2>
            <div className="sub">{accounts.length} total{unassigned ? ` · ${unassigned} unassigned` : ""}</div>
          </div>
        </div>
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
                      <div>{a.name}</div>
                      <div className="cell-sub">{a.externalId}</div>
                    </td>
                    <td><SourceChip s={a.platform} /></td>
                    <td>{a.currency}</td>
                    <td>
                      <form action={assignAccount} className="row" style={{ gap: 6, flexWrap: "nowrap", alignItems: "center" }}>
                        <input type="hidden" name="accountId" value={a.id} />
                        <select name="clientId" defaultValue={a.clientId ?? ""} aria-label={`Client for ${a.name}`}>
                          <option value="">— Unassigned —</option>
                          {clientRows.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                        <button className="btn secondary sm" type="submit">Save</button>
                      </form>
                    </td>
                    <td>
                      {a.lastError ? <span className="badge bad" title={a.lastError}>Error</span> : a.lastSyncedAt ? <span className="badge ok">Syncing</span> : <span className="badge">Waiting</span>}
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
