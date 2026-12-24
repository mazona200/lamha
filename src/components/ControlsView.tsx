import Link from "next/link";
import { dateTime, money, ratio, safeDiv } from "@/lib/format";
import type { ControlState, LoggedAction } from "@/lib/controls";
import type { T } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import { ControlButton } from "./ControlButton";

export type CampaignControlRow = {
  accountId: string;
  campaignId: string;
  name: string;
  clientName: string;
  spend: number;
  conversions: number;
  revenue: number;
  status: string | undefined;
};

// Meta's delivery status in words, and what can be done with it.
export function statusInfo(status: string | undefined, t: T): { label: string; cls: string; can: "pause" | "resume" | null } {
  switch (status) {
    case "ACTIVE": return { label: t("Active"), cls: "badge ok", can: "pause" };
    case "PAUSED": return { label: t("Paused"), cls: "badge warn", can: "resume" };
    case "CAMPAIGN_PAUSED": return { label: t("Campaign paused"), cls: "badge warn", can: null };
    case "ADSET_PAUSED": return { label: t("Ad set paused"), cls: "badge warn", can: null };
    case "ARCHIVED": return { label: t("Archived"), cls: "badge plain", can: null };
    case "DELETED": return { label: t("Deleted"), cls: "badge plain", can: null };
    case "WITH_ISSUES": return { label: t("Has issues"), cls: "badge bad", can: "pause" };
    case "IN_PROCESS": case "PENDING_REVIEW": case "PENDING_BILLING_INFO": case "DISAPPROVED":
      return { label: t("In review or blocked"), cls: "badge plain", can: null };
    default: return { label: t("Unknown"), cls: "badge plain", can: null };
  }
}

export function ControlsNotice({ state, t }: { state: ControlState; t: T }) {
  if (state === "ready") return null;
  const copy: Record<Exclude<ControlState, "ready">, { title: string; body: string; href?: string; cta?: string }> = {
    off: { title: t("Managing ads from AdNexus isn’t turned on yet"), body: t("Pausing and resuming needs Meta’s permission to manage ads, which Meta reviews before an app can ask for it. Once it is approved for this app, turn it on for the deployment and reconnect Meta.") },
    connect: { title: t("Connect Meta first"), body: t("Controls work on the ad accounts you have connected."), href: "/app/connections", cta: t("Connect Meta") },
    reconnect: { title: t("Meta needs to be reconnected"), body: t("The current Meta login can read numbers but isn’t allowed to change campaigns. Reconnect it and accept “manage ads”."), href: "/app/connections", cta: t("Reconnect Meta") },
  };
  const c = copy[state];
  return (
    <div className="card card-pad ctl-notice">
      <div>
        <h3>{c.title}</h3>
        <p className="small muted">{c.body}</p>
      </div>
      {c.href && <Link href={c.href} className="btn secondary">{c.cta}</Link>}
    </div>
  );
}

export function CampaignControls({ rows, state, currency, t }: { rows: CampaignControlRow[]; state: ControlState; currency: string; t: T }) {
  if (!rows.length) return <div className="card card-pad muted">{t("No Meta campaigns with spend in this range.")}</div>;
  const ready = state === "ready";
  return (
    <section className="card" aria-label={t("Campaigns")}>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t("Campaign")}</th>
              <th scope="col" className="r">{t("Spend")}</th>
              <th scope="col" className="r ctl-col">{t("Cost / result")}</th>
              <th scope="col" className="r ctl-col">{t("ROAS")}</th>
              {ready && <th scope="col" className="ctl-col">{t("Status")}</th>}
              {ready && <th scope="col" className="ctl-col" style={{ position: "relative" }}><span className="sr-only">{t("Action")}</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = statusInfo(r.status, t);
              return (
                <tr key={`${r.accountId}|${r.campaignId}`}>
                  <td>
                    <div className="truncate strong" title={r.name}>{r.name}</div>
                    <div className="cell-sub">{r.clientName}</div>
                    {ready && (
                      <div className="ctl-mobile">
                        <span className={st.cls}>{st.label}</span>
                        {st.can && <ControlButton accountId={r.accountId} kind="campaign" targetId={r.campaignId} name={r.name} context={r.clientName} to={st.can === "pause" ? "paused" : "active"} compact />}
                      </div>
                    )}
                  </td>
                  <td className="r num">{money(r.spend, currency, { compact: true })}</td>
                  <td className="r num ctl-col">{r.conversions ? money(safeDiv(r.spend, r.conversions), currency) : "–"}</td>
                  <td className="r num ctl-col">{r.revenue ? ratio(safeDiv(r.revenue, r.spend)) : "–"}</td>
                  {ready && <td className="ctl-col"><span className={st.cls}>{st.label}</span></td>}
                  {ready && (
                    <td className="r ctl-col">
                      {st.can && (
                        <ControlButton accountId={r.accountId} kind="campaign" targetId={r.campaignId} name={r.name} context={r.clientName} to={st.can === "pause" ? "paused" : "active"} compact />
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ActionHistory({ items, undoable, timeZone, lang, t }: { items: LoggedAction[]; undoable: Set<number>; timeZone: string; lang: Lang; t: T }) {
  return (
    <section className="card" aria-label={t("Recent changes")}>
      <div className="card-head">
        <div>
          <h2>{t("Recent changes")}</h2>
          <div className="sub">{t("Everything changed from AdNexus, who did it, and whether it went through.")}</div>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="card-body muted small">{t("Nothing has been changed from AdNexus yet.")}</div>
      ) : (
        <ul className="ctl-log">
          {items.map((a) => (
            <li key={a.id}>
              <div className="ctl-log-main">
                <span>
                  <b>{a.userName}</b> {t(a.action === "pause" ? (a.kind === "ad" ? "paused the ad" : "paused the campaign") : a.kind === "ad" ? "resumed the ad" : "resumed the campaign")} <b>{a.targetName}</b>
                  {a.clientName ? <span className="muted"> · {a.clientName}</span> : null}
                </span>
                <span className="small muted">{dateTime(a.createdAt, timeZone, lang)}{a.error ? ` · ${a.error}` : ""}</span>
              </div>
              <span className={a.status === "done" ? "badge ok" : "badge bad"}>{t(a.status === "done" ? "Done" : "Failed")}</span>
              {undoable.has(a.id) && (
                <ControlButton accountId={a.accountId} kind={a.kind} targetId={a.targetId} name={a.targetName} context={a.clientName ?? undefined} to="active" compact />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
