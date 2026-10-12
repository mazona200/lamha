import { asc, sql } from "drizzle-orm";
import { ActionForm } from "@/components/ActionForm";
import { PlatformChip } from "@/components/Report";
import { requireAdmin } from "@/lib/auth";
import { adAccounts, clients, getDb, users } from "@/lib/db";
import { assignAccount, createClient, createLogin, deleteClient, deleteLogin, resetPassword, updateClient } from "../actions";

export const dynamic = "force-dynamic";

export default async function ClientsAdmin() {
  const session = await requireAdmin();
  const db = getDb();
  const [clientRows, accounts, logins] = await Promise.all([
    db.select().from(clients).orderBy(asc(clients.name)),
    db.select().from(adAccounts).orderBy(sql`${adAccounts.clientId} is not null`, asc(adAccounts.name)),
    db.select().from(users).orderBy(asc(users.role), asc(users.email)),
  ]);
  const clientName = new Map(clientRows.map((c) => [c.id, c.name]));
  const unassigned = accounts.filter((a) => a.clientId == null).length;

  return (
    <main>
      <div className="page-head">
        <div>
          <h1>Clients &amp; logins</h1>
          <p className="muted">
            New ad accounts are matched to clients by name automatically. Accounts that start spending with no match get a new client
            created for them — rename or reassign here if needed.
          </p>
        </div>
      </div>

      <section className="card stack">
        <div className="card-head" style={{ marginBottom: 0 }}>
          <h2>Ad accounts</h2>
          <span className="muted small">{accounts.length} total · {unassigned} unassigned</span>
        </div>
        {accounts.length === 0 ? (
          <p className="muted">No ad accounts yet. They appear here after the first sync.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Platform</th>
                  <th>Currency</th>
                  <th>Client</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}<div className="muted small">{a.externalId}</div></td>
                    <td><PlatformChip p={a.platform} /></td>
                    <td>{a.currency}</td>
                    <td>
                      <form action={assignAccount} className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <input type="hidden" name="accountId" value={a.id} />
                        <select name="clientId" defaultValue={a.clientId ?? ""} aria-label={`Client for ${a.name}`}>
                          <option value="">— Unassigned —</option>
                          {clientRows.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                        <button className="btn ghost" type="submit">Save</button>
                      </form>
                    </td>
                    <td className="small">
                      {a.lastError ? <span className="status bad" title={a.lastError}>Error</span> : a.lastSyncedAt ? <span className="status ok">Syncing</span> : <span className="status">Waiting</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card stack">
        <div className="card-head" style={{ marginBottom: 0 }}>
          <h2>Clients</h2>
          <span className="muted small">{clientRows.length}</span>
        </div>
        <form action={createClient} className="row">
          <label className="field" style={{ flex: "1 1 200px" }}>
            New client name
            <input name="name" required placeholder="e.g. Rehana" />
          </label>
          <label className="field" style={{ flex: "2 1 260px" }}>
            Other names in their ad accounts (comma-separated, optional)
            <input name="keywords" placeholder="e.g. rehana store, rhn" />
          </label>
          <button className="btn" type="submit">Add client</button>
        </form>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Match keywords</th>
                <th>Accounts</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {clientRows.map((c) => {
                const formId = `client-${c.id}`;
                return (
                  <tr key={c.id}>
                    <td><input form={formId} name="name" defaultValue={c.name} aria-label="Client name" /></td>
                    <td><input form={formId} name="keywords" defaultValue={c.matchKeywords} aria-label="Match keywords" style={{ width: "100%" }} /></td>
                    <td>
                      <span className="chips">
                        {accounts.filter((a) => a.clientId === c.id).map((a) => <PlatformChip key={a.id} p={a.platform} />)}
                      </span>
                    </td>
                    <td className="r">
                      <span className="row" style={{ gap: 6, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                        <form id={formId} action={updateClient}>
                          <input type="hidden" name="id" value={c.id} />
                          <button className="btn ghost" type="submit">Save</button>
                        </form>
                        <a className="btn ghost" href={`/clients/${c.slug}`}>View</a>
                        <form action={deleteClient}>
                          <input type="hidden" name="id" value={c.id} />
                          <button className="btn danger" type="submit">Delete</button>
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

      <section className="card stack">
        <div className="card-head" style={{ marginBottom: 0 }}>
          <h2>Logins</h2>
          <span className="muted small">Team logins see everything. Client logins see only their own client.</span>
        </div>
        <ActionForm action={createLogin}>
          <label className="field" style={{ flex: "1 1 200px" }}>
            Email
            <input name="email" type="email" required />
          </label>
          <label className="field" style={{ flex: "1 1 160px" }}>
            Name
            <input name="name" />
          </label>
          <label className="field">
            Access
            <select name="role" defaultValue="client">
              <option value="client">Client (one client only)</option>
              <option value="admin">Dblshot team (everything)</option>
            </select>
          </label>
          <label className="field">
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
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Access</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {logins.map((u) => (
                <tr key={u.id}>
                  <td>{u.email}</td>
                  <td>{u.name}</td>
                  <td>{u.role === "admin" ? "Dblshot team" : `Client: ${clientName.get(u.clientId ?? -1) ?? "—"}`}</td>
                  <td className="r">
                    <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                      <ActionForm action={resetPassword}>
                        <input type="hidden" name="id" value={u.id} />
                        <button className="btn ghost" type="submit">Reset password</button>
                      </ActionForm>
                      {u.id !== session.userId && (
                        <form action={deleteLogin}>
                          <input type="hidden" name="id" value={u.id} />
                          <button className="btn danger" type="submit">Remove</button>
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
    </main>
  );
}
