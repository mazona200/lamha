import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { PrintButton } from "@/components/PrintButton";
import { getOrg, requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/config";
import { clients, getDb } from "@/lib/db";
import { money } from "@/lib/format";
import { dateLocale } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { ledgerMonth, ledgerSummary } from "@/lib/ledger";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Value ledger") };
}

const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

const BASIS: Record<string, string> = {
  overspend: "overspend avoided if acted on",
  underspend: "budget that would have gone unspent",
  waste: "extra spend against last week's efficiency",
  "below-goal": "spend that missed the client's goal",
};

// Everything AdNexus flagged in a month, what was at stake and how fast it was
// fixed: the agency's proof of value. Client logins see only their own.
export default async function Ledger({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const sp = await searchParams;
  const db = getDb();
  const thisMonth = todayISO(org.timezone).slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") && sp.month! <= thisMonth ? sp.month! : thisMonth;
  const isClient = session.role === "client";
  const clientList = isClient ? [] : await db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name));
  const picked = isClient ? session.clientId ?? -1 : Number(sp.client) || undefined;
  const items = await ledgerMonth(org.id, month, picked);
  const sum = ledgerSummary(items);
  const monthName = new Intl.DateTimeFormat(dateLocale(lang), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
  const when = (d: Date) => d.toLocaleString(dateLocale(lang), { timeZone: org.timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const dur = (h: number) => (h < 1 ? t("under an hour") : h < 48 ? t("{n} hours", { n: Math.round(h) }) : t("{n} days", { n: Math.round(h / 24) }));
  const q = (m: string) => `?month=${m}${picked && !isClient ? `&client=${picked}` : ""}`;
  const cur = org.currency;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{isClient ? t("Your dashboard") : t("Overview")}</span>
          <h1>{isClient ? t("What we caught for you") : t("Value ledger")}</h1>
          <p className="muted small">{t("Every problem flagged in your accounts, what was at stake, and how fast it was fixed.")}</p>
        </div>
        <div className="row no-print">
          <Link className="btn ghost sm" href={q(shift(month, -1))} aria-label={t("Previous month")}>←</Link>
          <span className="btn secondary sm" aria-live="polite">{monthName}</span>
          {month < thisMonth ? <Link className="btn ghost sm" href={q(shift(month, 1))} aria-label={t("Next month")}>→</Link> : <span className="btn ghost sm" aria-hidden style={{ opacity: 0.3 }}>→</span>}
          <PrintButton label={t("Save as PDF")} />
        </div>
      </div>

      {!isClient && clientList.length > 0 && (
        <form className="row no-print" method="get">
          <input type="hidden" name="month" value={month} />
          <Select name="client" defaultValue={picked ?? ""} aria-label={t("Client")} style={{ maxWidth: 260 }}>
            <option value="">{t("All clients")}</option>
            {clientList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <button className="btn secondary sm" type="submit">{t("Show")}</button>
        </form>
      )}

      <div className="kpis">
        <div className="kpi"><div className="top"><span className="label">{t("Issues caught")}</span></div><div className="value">{sum.count}</div><div className="foot"><span className="prev">{t("{n} critical", { n: sum.critical })}</span></div></div>
        <div className="kpi"><div className="top"><span className="label">{t("Money at stake")}</span></div><div className="value">{money(sum.value, cur, { compact: true })}</div><div className="foot"><span className="prev">{t("estimated")}</span></div></div>
        <div className="kpi"><div className="top"><span className="label">{t("Fixed")}</span></div><div className="value">{sum.fixed}<small className="muted"> / {sum.count}</small></div><div className="foot"><span className="prev">{sum.medianHours != null ? t("typically within {time}", { time: dur(sum.medianHours) }) : "–"}</span></div></div>
        {!isClient && <div className="kpi"><div className="top"><span className="label">{t("Clients covered")}</span></div><div className="value">{sum.clients}</div></div>}
      </div>

      {sum.count > 0 && (
        <p className="ledger-story">
          {t("In {month}, AdNexus flagged {n} issues with about {value} at stake. {fixed} were fixed{speed}.", {
            month: monthName,
            n: sum.count,
            value: money(sum.value, cur, { compact: true }),
            fixed: sum.fixed,
            speed: sum.medianHours != null ? t(", typically within {time}", { time: dur(sum.medianHours) }) : "",
          })}
        </p>
      )}

      <section className="card">
        {items.length === 0 ? (
          <div className="empty">
            <p>{month === thisMonth ? t("Nothing flagged yet this month. Issues are logged after each sync, from when this ledger started.") : t("Nothing was flagged this month.")}</p>
          </div>
        ) : (
          <ul className="ledger">
            {items.map((i) => {
              const fixedIn = i.resolvedAt ? (i.resolvedAt.getTime() - i.detectedAt.getTime()) / 3_600_000 : null;
              return (
                <li key={i.id} className={i.tone}>
                  <div className="ledger-when small muted">{when(i.detectedAt)}</div>
                  <div className="ledger-what">
                    {i.clientName && !isClient && <span className="small muted">{i.clientName}</span>}
                    <b>{i.title}</b>
                    {i.detail && <span className="small muted">{i.detail}</span>}
                  </div>
                  <div className="ledger-value">
                    {i.value > 0 ? (
                      <>
                        <b>{money(i.value, cur, { compact: true })}</b>
                        {i.basis && <span className="small muted">{t(BASIS[i.basis] ?? "")}</span>}
                      </>
                    ) : (
                      <span className="small muted">–</span>
                    )}
                  </div>
                  <div className="ledger-status small">
                    {fixedIn != null ? <span className="badge ok">{t("Fixed in {time}", { time: dur(fixedIn) })}</span> : <span className="badge warn">{t("Still open")}</span>}
                    {i.handledBy && <span className="muted">{t("by {name}", { name: i.handledBy })}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="small subtle">{t("Amounts are estimates from the numbers at the time: overspend from the month's pace, waste from the change in cost per result. They show what was at stake, not a guaranteed saving.")}</p>
    </main>
  );
}
