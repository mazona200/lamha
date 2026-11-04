import Link from "next/link";
import { assignAlert, resolveAlert } from "@/app/app/actions";
import type { Attention } from "@/lib/attention";
import { change, money, safeDiv } from "@/lib/format";
import type { T } from "@/lib/i18n";
import type { Pacing } from "@/lib/pacing";
import type { ClientRow, Metrics } from "@/lib/queries";
import { SourceIcons } from "@/lib/sources";
import { Spark } from "./Kpis";
import { Select } from "./Select";

const SHOWN = 4;

// What needs someone to act, one line each with the fix. The rest folds away.
// With `team` (staff only), each line can be assigned or marked done.
export function AttentionList({ items, team, t }: { items: Attention[]; team?: { id: number; name: string }[]; t: T }) {
  if (!items.length) {
    return (
      <section className="attention clear" aria-label={t("Needs attention")}>
        <span className="attn-dot good" aria-hidden />
        <b>{t("All clear.")}</b>
        <span className="muted small">{t("No budgets running over, no broken connections, no big drops this week.")}</span>
        {team && <Link href="/app/alerts" className="small" style={{ marginInlineStart: "auto" }}>{t("History")}</Link>}
      </section>
    );
  }
  const row = (a: Attention) => {
    const hidden = (
      <>
        <input type="hidden" name="key" value={a.key} />
        <input type="hidden" name="title" value={a.title} />
        <input type="hidden" name="client" value={a.client ?? ""} />
      </>
    );
    return (
      <li key={a.key} className={a.tone}>
        <span className={`attn-dot ${a.tone}`} aria-hidden />
        <div className="attn-text">
          <span>
            {a.client && <b>{a.client}: </b>}
            {a.title}
          </span>
          {a.detail && <span className="small muted">{a.detail}</span>}
          {a.assignee && <span className="attn-owner small">{t("→ {name}", { name: a.assignee.name })}</span>}
        </div>
        <div className="attn-actions">
          <Link href={a.href} className="btn secondary sm">{a.cta}</Link>
          {team && (
            <details className="attn-menu">
              <summary className="btn ghost sm" aria-label={t("More for: {title}", { title: a.title })}>⋯</summary>
              <div className="pop-panel right attn-pop">
                <form action={assignAlert} className="attn-assign">
                  {hidden}
                  <Select name="assigneeId" defaultValue={a.assignee?.id ?? ""} aria-label={t("Assign to")} required>
                    <option value="" disabled>{t("Assign to…")}</option>
                    {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </Select>
                  <button className="btn sm" type="submit">{t("Assign")}</button>
                </form>
                <form action={resolveAlert}>
                  {hidden}
                  <button className="pop-item" type="submit">{t("✓ Mark done (hide for 3 days)")}</button>
                </form>
              </div>
            </details>
          )}
        </div>
      </li>
    );
  };
  return (
    <section className="card attention" aria-label={t("Needs attention")}>
      <div className="card-head">
        <h2>{t("Needs attention")}</h2>
        <span className="small muted">
          {t("{urgent} urgent · {watch} to watch", { urgent: items.filter((i) => i.tone === "bad").length, watch: items.filter((i) => i.tone === "warn").length })}
          {team && <> · <Link href="/app/alerts">{t("History")}</Link></>}
        </span>
      </div>
      <ul className="attn-list">{items.slice(0, SHOWN).map(row)}</ul>
      {items.length > SHOWN && (
        <details className="attn-more">
          <summary>{t("Show {n} more", { n: items.length - SHOWN })}</summary>
          <ul className="attn-list">{items.slice(SHOWN).map(row)}</ul>
        </details>
      )}
    </section>
  );
}

// Today's spend so far against yesterday, and where today is heading at the
// current pace. Data is as fresh as the last sync (shown).
export function TodayTile({
  today,
  yesterday,
  currency,
  timeZone,
  syncedAt,
  incomplete = false,
  t,
  locale,
}: {
  today: Metrics;
  yesterday: Metrics;
  currency: string;
  timeZone: string;
  syncedAt: Date | null;
  // A sync failed or is overdue, so "today" may be short.
  incomplete?: boolean;
  t: T;
  // Date locale for the "Updated" time (lib/i18n dateLocale).
  locale: string;
}) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone }).format(new Date()).split(":").map(Number);
  const dayShare = (h * 60 + m) / 1440;
  // Too early in the day to project anything sensible.
  const projected = dayShare >= 0.15 && today.spend > 0 ? today.spend / dayShare : null;
  const vs = projected != null ? change(projected, yesterday.spend) : null;
  const time = (d: Date) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone }).format(d);
  const resultsLine = (n: number, spend: number) =>
    n ? t("{n} results · {cost} each", { n: n.toLocaleString("en-US"), cost: money(safeDiv(spend, n), currency) }) : t("{n} results", { n: n.toLocaleString("en-US") });
  const sameDay = syncedAt && new Intl.DateTimeFormat("en-CA", { timeZone }).format(syncedAt) === new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  return (
    <section className="card today-tile" aria-label={t("Today so far")}>
      <div className="today-cell">
        <span className="label">{t("Today so far")}</span>
        <b className="num">{money(today.spend, currency, { compact: true })}</b>
        <span className="small muted">{resultsLine(today.conversions, today.spend)}</span>
      </div>
      <div className="today-cell">
        <span className="label">{t("Yesterday")}</span>
        <b className="num">{money(yesterday.spend, currency, { compact: true })}</b>
        <span className="small muted">{resultsLine(yesterday.conversions, yesterday.spend)}</span>
      </div>
      <div className="today-cell">
        <span className="label">{t("Heading for")}</span>
        <b className="num">{projected != null ? money(projected, currency, { compact: true }) : "–"}</b>
        <span className={`small ${vs == null ? "muted" : Math.abs(vs) < 0.1 ? "muted" : vs > 0 ? "today-up" : "today-down"}`}>
          {projected == null ? t("Too early to tell") : vs == null ? t("at today’s pace") : t("{change} vs yesterday", { change: `${vs > 0 ? "+" : "−"}${Math.round(Math.abs(vs) * 100)}%` })}
        </span>
      </div>
      <div className="today-cell today-sync small muted">
        {syncedAt ? t("Updated {time}", { time: sameDay ? time(syncedAt) : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone }).format(syncedAt) }) : t("Not synced yet")}
        {incomplete ? <span className="badge warn plain">{t("May be incomplete")}</span> : <span>{t("Refreshes automatically when older than an hour")}</span>}
      </div>
    </section>
  );
}

type Goal = { targetCpr: number | null; targetRoas: number | null };
type Status = { tone: "bad" | "warn" | "good" | ""; label: string };

export function clientStatus(r: Metrics, pace: Pacing | undefined, goal: Goal | undefined): Status {
  const cpr = safeDiv(r.spend, r.conversions);
  const roas = safeDiv(r.revenue, r.spend);
  if (pace?.status === "over") return { tone: "bad", label: "Over budget" };
  if (goal?.targetCpr && r.conversions >= 3 && cpr > goal.targetCpr * 1.1) return { tone: cpr > goal.targetCpr * 1.3 ? "bad" : "warn", label: "Above cost goal" };
  if (goal?.targetRoas && r.spend > 0 && roas < goal.targetRoas * 0.9) return { tone: "warn", label: "Below ROAS goal" };
  if (pace?.status === "under" && pace.forecast < pace.budget * 0.8) return { tone: "warn", label: "Underspending" };
  if (goal?.targetCpr || goal?.targetRoas) return { tone: "good", label: "On goal" };
  if (pace) return { tone: "good", label: "On budget" };
  return { tone: "", label: "No goal set" };
}

// One card per client: easier to scan on a phone than the table.
export function ClientCards({
  rows,
  pace,
  goals,
  currency,
  query,
  t,
}: {
  rows: ClientRow[];
  pace: Pacing[];
  goals: Map<number, Goal>;
  currency: string;
  query: string;
  t: T;
}) {
  return (
    <section className="stack" style={{ gap: 10 }} aria-label={t("Clients")}>
      <div className="between">
        <h2>{t("Clients")}</h2>
        <span className="small muted">{t("{n} with activity in this period", { n: rows.length })}</span>
      </div>
      <div className="client-cards">
        {rows.map((r) => {
          const p = r.clientId != null ? pace.find((x) => x.clientId === r.clientId) : undefined;
          const g = r.clientId != null ? goals.get(r.clientId) : undefined;
          const st = r.clientId == null ? { tone: "warn" as const, label: "Not assigned" } : clientStatus(r, p, g);
          const d = change(r.spend, r.prevSpend);
          const cpr = safeDiv(r.spend, r.conversions);
          return (
            <Link key={r.clientId ?? "none"} href={r.slug ? `/app/clients/${r.slug}${query}` : "/app/team"} className="card client-card">
              <div className="between" style={{ flexWrap: "nowrap" }}>
                <b className="client-name">{r.name}</b>
                <span className={`status-pill ${st.tone}`}>{t(st.label)}</span>
              </div>
              <div className="client-spend">
                <span className="num">{money(r.spend, currency, { compact: true })}</span>
                {d != null && Number.isFinite(d) && <span className="small muted">{t("{change} vs before", { change: `${d > 0 ? "↑" : d < 0 ? "↓" : ""}${Math.abs(Math.round(d * 100))}%` })}</span>}
              </div>
              <div className="client-meta small">
                <span><b className="num">{r.conversions.toLocaleString("en-US")}</b> {t("results")}</span>
                <span>
                  <b className="num">{Number.isFinite(cpr) ? money(cpr, currency) : "–"}</b> {t("each")}
                  {g?.targetCpr ? <span className="muted"> · {t("goal {amount}", { amount: money(g.targetCpr, currency) })}</span> : null}
                </span>
              </div>
              <div className="between" style={{ flexWrap: "nowrap" }}>
                <SourceIcons list={r.sources} t={t} />
                <Spark values={r.trend} />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
