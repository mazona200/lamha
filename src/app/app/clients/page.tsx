import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { AddClient } from "@/components/AddClient";
import { FilterBar } from "@/components/FilterBar";
import { Spark } from "@/components/Kpis";
import { getOrg, requireAdmin } from "@/lib/auth";
import { clients, getDb } from "@/lib/db";
import { change, count, money, ratio, safeDiv } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { byClient, parseRange, RANGE_PRESETS } from "@/lib/queries";
import { SOURCE_LABEL, SOURCE_ORDER, SourceIcon } from "@/lib/sources";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Clients") };
}

export default async function ClientsIndex({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const session = await requireAdmin();
  const org = await getOrg(session.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const range = parseRange(await searchParams, org.timezone, "30d", lang);
  const [rows, all] = await Promise.all([
    byClient(range, { orgId: org.id }),
    getDb().select().from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
  ]);
  const active = new Set(rows.map((r) => r.clientId));
  const idle = all.filter((c) => !active.has(c.id));
  const qs = `?range=${range.key}${range.key === "custom" ? `&from=${range.from}&to=${range.to}` : ""}`;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <h1>{t("Clients")}</h1>
          <p className="muted small">{t("{n} clients · {active} active in {range}", { n: all.length, active: rows.length, range: t(range.label).toLowerCase() })}</p>
        </div>
        <div className="row">
          {all.length > 0 && <Link href="/app/team" className="btn secondary">{t("Manage clients")}</Link>}
          <AddClient primary={all.length > 0} />
        </div>
      </div>
      {all.length === 0 && rows.length === 0 ? (
        <section className="card empty">
          <h2>{t("No clients yet")}</h2>
          <p>{t("Add each brand you manage. Ad accounts whose names match are linked to it automatically.")}</p>
          <AddClient primary label={t("Add your first client")} />
        </section>
      ) : (
        <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={[]} showClients={false} />
      )}

      <div className="platforms">
        {rows.map((r) => {
          const d = change(r.spend, r.prevSpend);
          const body = (
            <>
              <div className="between">
                <h2 style={{ fontSize: 16 }}>{r.name}</h2>
                {d != null && <span className="delta">{d > 0 ? "↑" : d < 0 ? "↓" : ""}{Math.abs(d * 100).toFixed(0)}%</span>}
              </div>
              <div className="between" style={{ alignItems: "end" }}>
                <div>
                  <div className="subtle small">{t("Spend")}</div>
                  <div className="num" style={{ fontSize: 22, fontWeight: 650 }}>{money(r.spend, org.currency, { compact: true })}</div>
                </div>
                <Spark values={r.trend} />
              </div>
              <div className="between small">
                <span><span className="subtle">{t("Results")} </span><b className="num">{count(r.conversions)}</b></span>
                <span><span className="subtle">{t("CPR")} </span><b className="num">{money(safeDiv(r.spend, r.conversions), org.currency)}</b></span>
                {r.revenue > 0 && <span><span className="subtle">{t("ROAS")} </span><b className="num">{ratio(safeDiv(r.revenue, r.spend))}</b></span>}
              </div>
              <div className="chips">
                {SOURCE_ORDER.filter((s) => r.sources.includes(s)).map((s) => (
                  <span key={s} className="chip"><SourceIcon s={s} />{t(SOURCE_LABEL[s])}</span>
                ))}
              </div>
            </>
          );
          return r.slug ? (
            <Link key={r.clientId} href={`/app/clients/${r.slug}${qs}`} className="card platform" style={{ textDecoration: "none" }}>
              {body}
            </Link>
          ) : (
            <Link key="none" href="/app/team" className="card platform" style={{ textDecoration: "none", borderStyle: "dashed" }}>
              {body}
              <span className="small muted">{t("Assign these accounts to a client →")}</span>
            </Link>
          );
        })}
      </div>

      {idle.length > 0 && (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>{t("No activity in this period")}</h2>
              <div className="sub">{idle.length === 1 ? t("1 client") : t("{n} clients", { n: idle.length })}</div>
            </div>
          </div>
          <div className="card-body chips">
            {idle.map((c) => (
              <Link key={c.id} href={`/app/clients/${c.slug}${qs}`} className="btn secondary sm">{c.name}</Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
