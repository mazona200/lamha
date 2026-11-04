import { desc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { ActionForm } from "@/components/ActionForm";
import { getOrg, requireAdmin } from "@/lib/auth";
import { CURRENCIES } from "@/lib/config";
import { audits, getDb } from "@/lib/db";
import { dateTime, money } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { createAudit, deleteAudit } from "./actions";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Prospect audits") };
}

const PLATFORMS = ["Meta", "Google", "TikTok", "Snapchat", "Amazon", "Talabat", "Noon"];

export default async function Audits() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const list = await getDb().select().from(audits).where(eq(audits.orgId, org.id)).orderBy(desc(audits.createdAt)).limit(100);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Sales")}</span>
          <h1>{t("Prospect audits")}</h1>
          <p className="muted small">{t("Type in a prospect's numbers and get a page with your brand that compares them with the clients you manage and lists what you'd fix. Send the link; you'll see when they open it.")}</p>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <div className="card-head"><div><h2>{t("New audit")}</h2><div className="sub">{t("Monthly numbers from the prospect's ad accounts or a screenshot.")}</div></div></div>
          <div className="card-body">
            <ActionForm action={createAudit} className="stack" resetOnSuccess>
              <label className="field">{t("Prospect")}<input name="prospect" required maxLength={120} placeholder={t("e.g. Koshary House")} /></label>
              <div className="row">
                <label className="field" style={{ flex: "2 1 160px" }}>{t("Monthly ad spend")}<input name="spend" inputMode="decimal" required /></label>
                <label className="field" style={{ flex: "1 1 100px" }}>{t("Currency")}<Select name="currency" defaultValue={org.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></label>
              </div>
              <div className="row">
                <label className="field" style={{ flex: "1 1 140px" }}>{t("Results a month")}<input name="results" inputMode="decimal" required /></label>
                <label className="field" style={{ flex: "1 1 140px" }}>
                  {t("Result type")}
                  <Select name="resultType" defaultValue="purchases">
                    <option value="purchases">{t("Purchases")}</option>
                    <option value="leads">{t("Leads")}</option>
                    <option value="messages">{t("Conversations")}</option>
                  </Select>
                </label>
              </div>
              <div className="row">
                <label className="field" style={{ flex: "1 1 140px" }}><span>{t("Sales from ads a month")} <span className="hint">{t("(optional)")}</span></span><input name="revenue" inputMode="decimal" /></label>
                <label className="field" style={{ flex: "1 1 140px" }}><span>{t("Cancelled or returned %")} <span className="hint">{t("(optional)")}</span></span><input name="returnRate" inputMode="decimal" placeholder="e.g. 25" /></label>
              </div>
              <fieldset className="row" style={{ border: 0, padding: 0, margin: 0, gap: "6px 14px" }}>
                <legend className="small muted" style={{ marginBottom: 6 }}>{t("Platforms they use")}</legend>
                {PLATFORMS.map((p) => (
                  <label key={p} className="small" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="platforms" value={p} defaultChecked={p === "Meta"} />{p}</label>
                ))}
              </fieldset>
              <label className="field"><span>{t("Your note to them")} <span className="hint">{t("(optional, shown on the page)")}</span></span><textarea name="note" rows={3} maxLength={1500} /></label>
              <div className="row">
                <label className="field" style={{ flex: "1 1 160px" }}><span>{t("Your WhatsApp")} <span className="hint">{t("(with country code)")}</span></span><input name="whatsapp" inputMode="tel" placeholder="201001234567" /></label>
                <label className="field" style={{ flex: "1 1 160px" }}><span>{t("Your email")} <span className="hint">{t("(optional)")}</span></span><input name="email" type="email" /></label>
              </div>
              <div><button className="btn" type="submit">{t("Create audit page")}</button></div>
            </ActionForm>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><div><h2>{t("Your audits")}</h2><div className="sub">{list.length ? t("{n} audits", { n: list.length }) : t("None yet.")}</div></div></div>
          {list.length > 0 && (
            <ul className="approval-list" style={{ padding: "0 16px 16px" }}>
              {list.map((a) => (
                <li key={a.id} className="approval">
                  <div className="between"><b>{a.prospect}</b><span className={`badge ${a.views ? "ok" : "plain"}`}>{a.views ? t("Opened {n}×", { n: a.views }) : t("Not opened yet")}</span></div>
                  <span className="small muted">{money(a.inputs.spend, a.currency, { compact: true })} {t("a month")} · {dateTime(a.createdAt, org.timezone, lang)}</span>
                  <code className="copy small" style={{ overflowWrap: "anywhere" }}>{`${origin}/a/${a.token}`}</code>
                  <div className="row">
                    <a className="btn secondary sm" href={`/a/${a.token}`} target="_blank" rel="noopener">{t("Open")}</a>
                    <form action={deleteAudit}><input type="hidden" name="id" value={a.id} /><button className="btn ghost sm" type="submit">{t("Delete")}</button></form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
