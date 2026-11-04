import { and, desc, eq, inArray } from "drizzle-orm";
import { ActionForm } from "@/components/ActionForm";
import { decideApproval, requestApproval, withdrawApproval } from "@/app/app/approval-actions";
import { approvals, getDb, users } from "@/lib/db";
import { money } from "@/lib/format";
import { dateLocale, type Lang, type T } from "@/lib/i18n";
import { Select } from "./Select";

const KIND_LABEL = { budget: "Budget change", creative: "New creative", campaign: "New campaign", other: "Other" } as const;
const STATUS = {
  pending: { cls: "warn", label: "Waiting for client" },
  approved: { cls: "ok", label: "Approved" },
  rejected: { cls: "bad", label: "Not approved" },
  withdrawn: { cls: "plain", label: "Withdrawn" },
} as const;

// Requests the agency sends and the client decides on, on the client's page.
// Clients see what waits for them first; the agency sees status and history.
export async function Approvals({
  orgId,
  client,
  isClient,
  currency,
  timeZone,
  lang,
  t,
  appUrl,
}: {
  orgId: number;
  client: { id: number; name: string; whatsapp: string | null; slug: string };
  isClient: boolean;
  currency: string;
  timeZone: string;
  lang: Lang;
  t: T;
  appUrl: string;
}) {
  const db = getDb();
  const rows = await db
    .select()
    .from(approvals)
    .where(and(eq(approvals.orgId, orgId), eq(approvals.clientId, client.id), isClient ? inArray(approvals.status, ["pending", "approved", "rejected"]) : undefined))
    .orderBy(desc(approvals.createdAt))
    .limit(30);
  const ids = [...new Set(rows.flatMap((r) => [r.createdBy, r.decidedBy]).filter((x): x is number => x != null))];
  const names = new Map((ids.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids)) : []).map((u) => [u.id, u.name]));
  const pending = rows.filter((r) => r.status === "pending");
  const history = rows.filter((r) => r.status !== "pending").slice(0, 8);
  if (isClient && rows.length === 0) return null;
  const when = (d: Date) => d.toLocaleString(dateLocale(lang), { timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const wa = client.whatsapp
    ? `https://wa.me/${client.whatsapp}?text=${encodeURIComponent(t("Hi! There's something waiting for your approval on your dashboard: {url}", { url: `${appUrl}/app/clients/${client.slug}` }))}`
    : null;

  const item = (r: (typeof rows)[number]) => (
    <li key={r.id} className={`approval ${r.status}`}>
      <div className="between">
        <span className="small muted">{t(KIND_LABEL[r.kind])} · {when(r.createdAt)}{r.createdBy && names.get(r.createdBy) ? ` · ${names.get(r.createdBy)}` : ""}</span>
        <span className={`badge ${STATUS[r.status].cls}`}>{t(STATUS[r.status].label)}</span>
      </div>
      <b>{r.title}</b>
      {r.details && <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{r.details}</p>}
      <div className="row small">
        {r.amount != null && <span>{t("Amount")}: <b>{money(r.amount, currency)}</b></span>}
        {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer">{t("Open link")} ↗</a>}
      </div>
      {r.status !== "pending" && r.status !== "withdrawn" && (
        <p className="small muted" style={{ margin: 0 }}>
          {r.decidedAt && t("Decided {when}", { when: when(r.decidedAt) })}{r.decidedBy && names.get(r.decidedBy) ? ` · ${names.get(r.decidedBy)}` : ""}
          {r.comment && <> · “{r.comment}”</>}
        </p>
      )}
      {r.status === "pending" && isClient && (
        <form action={decideApproval} className="stack" style={{ gap: 8 }}>
          <input type="hidden" name="id" value={r.id} />
          <input name="comment" placeholder={t("Add a note (optional)")} aria-label={t("Add a note (optional)")} maxLength={1000} />
          <div className="row">
            <button className="btn" type="submit" name="decision" value="approved">{t("Approve")}</button>
            <button className="btn secondary" type="submit" name="decision" value="rejected">{t("Don't approve")}</button>
          </div>
        </form>
      )}
      {r.status === "pending" && !isClient && (
        <div className="row">
          {wa && <a className="btn ghost sm" href={wa} target="_blank" rel="noopener noreferrer">{t("Remind on WhatsApp")}</a>}
          <form action={withdrawApproval}>
            <input type="hidden" name="id" value={r.id} />
            <button className="btn ghost sm" type="submit">{t("Withdraw")}</button>
          </form>
        </div>
      )}
    </li>
  );

  return (
    <section className={`card approvals ${isClient && pending.length ? "attention" : ""}`}>
      <div className="card-head">
        <div>
          <h2>{isClient ? (pending.length ? t("Waiting for your approval") : t("Approvals")) : t("Client approvals")}</h2>
          <div className="sub">
            {isClient
              ? pending.length
                ? t("{agency} needs your go-ahead on {n}.", { agency: t("your agency"), n: pending.length })
                : t("Your past decisions.")
              : t("Ask {client} to sign off on budget changes, creatives or campaigns. Every decision is kept.", { client: client.name })}
          </div>
        </div>
      </div>
      <div className="card-body stack">
        {pending.length > 0 && <ul className="approval-list">{pending.map(item)}</ul>}
        {!isClient && (
          <details className="approval-new">
            <summary className="btn secondary sm">{t("Ask for approval")}</summary>
            <ActionForm action={requestApproval} className="stack" resetOnSuccess>
              <input type="hidden" name="clientId" value={client.id} />
              <div className="row">
                <label className="field" style={{ flex: "1 1 160px" }}>
                  {t("Type")}
                  <Select name="kind" defaultValue="budget">
                    {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
                  </Select>
                </label>
                <label className="field" style={{ flex: "3 1 240px" }}>
                  {t("What needs approving")}
                  <input name="title" required maxLength={200} placeholder={t("e.g. Raise the November budget to 60,000")} />
                </label>
              </div>
              <label className="field">
                <span>{t("Details")} <span className="hint">{t("(why, and what happens next)")}</span></span>
                <textarea name="details" rows={3} maxLength={2000} />
              </label>
              <div className="row">
                <label className="field" style={{ flex: "1 1 140px" }}>
                  <span>{t("Amount")} <span className="hint">({currency}, {t("optional")})</span></span>
                  <input name="amount" inputMode="decimal" />
                </label>
                <label className="field" style={{ flex: "2 1 220px" }}>
                  <span>{t("Link")} <span className="hint">{t("(creative preview, plan… optional)")}</span></span>
                  <input name="link" type="url" placeholder="https://" />
                </label>
              </div>
              <div><button className="btn" type="submit">{t("Send to client")}</button></div>
            </ActionForm>
          </details>
        )}
        {history.length > 0 && (
          <>
            <h3 className="small muted" style={{ margin: "6px 0 0" }}>{t("History")}</h3>
            <ul className="approval-list">{history.map(item)}</ul>
          </>
        )}
        {!isClient && rows.length === 0 && <p className="small muted" style={{ margin: 0 }}>{t("No approvals yet.")}</p>}
      </div>
    </section>
  );
}
