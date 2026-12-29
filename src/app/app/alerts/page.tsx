import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "next/link";
import { getOrg, requireAdmin } from "@/lib/auth";
import { alertStates, DONE_HIDES_MS, hiddenAsDone } from "@/lib/alerts";
import { alertActions, getDb, users } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { reopenAlert } from "../actions";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Alert history") };
}

const VERB = { assign: "{by} assigned to {assignee}", done: "{by} marked done", reopen: "{by} reopened" } as const;

// Who handled which "Needs attention" item, and the ones hidden as done.
export default async function AlertHistory() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const db = getDb();
  const assignee = alias(users, "assignee");
  const by = alias(users, "by");
  const [rows, states] = await Promise.all([
    db
      .select({ id: alertActions.id, key: alertActions.key, title: alertActions.title, client: alertActions.client, action: alertActions.action, at: alertActions.at, assignee: assignee.name, by: by.name })
      .from(alertActions)
      .leftJoin(assignee, eq(assignee.id, alertActions.assigneeId))
      .leftJoin(by, eq(by.id, alertActions.byUserId))
      .where(eq(alertActions.orgId, org.id))
      .orderBy(desc(alertActions.at))
      .limit(200),
    alertStates(org.id),
  ]);
  const doneNow = rows.filter((r, i) => rows.findIndex((x) => x.key === r.key) === i && hiddenAsDone(states.get(r.key)));

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            <Link href="/app/overview">{t("Overview")}</Link>
            <span>/</span>
          </nav>
          <h1>{t("Alert history")}</h1>
          <p className="muted small">{t("Who picked up which alert. Done alerts stay hidden for {n} days, then come back if the problem is still there.", { n: DONE_HIDES_MS / 86_400_000 })}</p>
        </div>
      </div>

      {doneNow.length > 0 && (
        <section className="card">
          <div className="card-head"><h2>{t("Hidden as done")}</h2></div>
          <ul className="attn-list">
            {doneNow.map((r) => (
              <li key={r.key}>
                <span className="attn-dot good" aria-hidden />
                <div className="attn-text">
                  <span>{r.client && <b>{r.client}: </b>}{r.title}</span>
                  <span className="small muted">{t("Done by {name}", { name: r.by ?? t("someone") })} · {dateTime(r.at, org.timezone, lang)}</span>
                </div>
                <form action={reopenAlert}>
                  <input type="hidden" name="key" value={r.key} />
                  <input type="hidden" name="title" value={r.title} />
                  <input type="hidden" name="client" value={r.client ?? ""} />
                  <button className="btn secondary sm" type="submit">{t("Reopen")}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <div className="card-head"><h2>{t("Everything")}</h2><span className="small muted">{t("Last {n} actions", { n: rows.length })}</span></div>
        {rows.length === 0 ? (
          <div className="empty"><p>{t("Nothing yet. Assign or mark alerts done from “Needs attention” on the overview.")}</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th scope="col">{t("When")}</th><th scope="col">{t("Alert")}</th><th scope="col">{t("What happened")}</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="muted">{dateTime(r.at, org.timezone, lang)}</td>
                    <td><div className="truncate">{r.client && <b>{r.client}: </b>}{r.title}</div></td>
                    <td>{t(VERB[r.action], { by: r.by ?? t("Someone"), assignee: r.assignee ?? t("someone") })}</td>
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
