import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { HoldButton } from "@/components/HoldButton";
import { PrintButton } from "@/components/PrintButton";
import { getOrg, requireAdmin } from "@/lib/auth";
import { getDb, invoices } from "@/lib/db";
import { dateLocale, type Lang } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { invoiceTotals } from "@/lib/invoices";
import { deleteInvoice, setInvoiceStatus, updateInvoice } from "../../actions";

export const dynamic = "force-dynamic";

const day = (iso: string, lang: Lang) => new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const d8 = (iso: string) => day(iso, lang);
  const id = Number((await params).id);
  const [inv] = Number.isInteger(id) ? await getDb().select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.orgId, org.id))) : [];
  if (!inv) notFound();
  const b = org.billing ?? {};
  const sums = invoiceTotals(inv.lines, inv.taxPercent);
  const n = (v: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  const status = (to: "draft" | "sent" | "paid", label: string, primary = false) => (
    <form action={setInvoiceStatus}>
      <input type="hidden" name="id" value={inv.id} />
      <input type="hidden" name="status" value={to} />
      <button className={`btn ${primary ? "" : "secondary"} sm`} type="submit">{label}</button>
    </form>
  );

  return (
    <main className="page">
      <div className="page-head no-print">
        <div className="titles">
          <nav className="crumbs" aria-label={t("Breadcrumb")}>
            <Link href="/app/invoices">{t("Invoices")}</Link>
            <span>/</span>
          </nav>
          <h1>{inv.number}</h1>
          <p className="muted small">{inv.clientName} · <span className={`status-pill ${inv.status === "paid" ? "good" : inv.status === "sent" ? "warn" : ""}`}>{inv.status === "draft" ? t("Draft") : inv.status === "sent" ? t("Sent, awaiting payment") : t("Paid")}</span></p>
        </div>
        <div className="row">
          <PrintButton label={t("Download PDF / print")} />
          {inv.status === "draft" && status("sent", t("Mark as sent"), true)}
          {inv.status === "sent" && status("paid", t("Mark as paid"), true)}
          {inv.status !== "draft" && status("draft", t("Back to draft"))}
        </div>
      </div>

      <article className="invoice-doc" aria-label={t("Invoice {number}", { number: inv.number })}>
        <header className="inv-head">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {org.logo ? <img src={org.logo} alt={org.name} className="inv-logo" /> : <b className="inv-brand">{b.legalName ?? org.name}</b>}
            <div className="inv-from">
              {b.legalName && <div><b>{b.legalName}</b></div>}
              {b.address && <div className="pre">{b.address}</div>}
              {b.taxId && <div>{t("Tax ID: {id}", { id: b.taxId })}</div>}
            </div>
          </div>
          <div className="inv-meta">
            <div className="inv-title">{t("INVOICE")}</div>
            <div><span>{t("Number")}</span><b>{inv.number}</b></div>
            <div><span>{t("Issued")}</span><b>{d8(inv.issuedAt)}</b></div>
            <div><span>{t("Due")}</span><b>{d8(inv.dueAt)}</b></div>
            <div><span>{t("Period")}</span><b>{d8(inv.periodFrom)} – {d8(inv.periodTo)}</b></div>
          </div>
        </header>
        <div className="inv-to">
          <span>{t("Bill to")}</span>
          <b>{inv.clientName}</b>
        </div>
        <table className="inv-lines">
          <thead>
            <tr><th>{t("Description")}</th><th className="r">{t("Amount ({currency})", { currency: inv.currency })}</th></tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i}><td>{l.label}</td><td className="r">{n(l.amount)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td className="r">{t("Subtotal")}</td><td className="r">{n(sums.subtotal)}</td></tr>
            {inv.taxPercent > 0 && <tr><td className="r">{t("Tax ({pct}%)", { pct: inv.taxPercent })}</td><td className="r">{n(sums.tax)}</td></tr>}
            <tr className="inv-total"><td className="r">{t("Total due")}</td><td className="r">{inv.currency} {n(sums.total)}</td></tr>
          </tfoot>
        </table>
        {inv.notes && <p className="inv-notes pre">{inv.notes}</p>}
        {b.bank && (
          <div className="inv-bank">
            <span>{t("Payment details")}</span>
            <div className="pre">{b.bank}</div>
          </div>
        )}
        {b.footer && <footer className="inv-footer pre">{b.footer}</footer>}
      </article>

      {inv.status === "draft" && (
        <section className="card no-print">
          <div className="card-head"><h2>{t("Edit draft")}</h2></div>
          <div className="card-body">
            <ActionForm action={updateInvoice} className="stack">
              <input type="hidden" name="id" value={inv.id} />
              {Array.from({ length: Math.max(inv.lines.length + 2, 4) }, (_, i) => inv.lines[i] ?? { label: "", amount: NaN }).slice(0, 8).map((l, i) => (
                <div key={i} className="row">
                  <label className="field" style={{ flex: "3 1 260px" }}>
                    {i === 0 ? t("Description") : <span className="sr-only">{t("Description {n}", { n: i + 1 })}</span>}
                    <input name={`label${i}`} defaultValue={l.label} placeholder={i >= inv.lines.length ? t("Add a line (optional)") : undefined} />
                  </label>
                  <label className="field" style={{ flex: "1 1 120px" }}>
                    {i === 0 ? t("Amount ({currency})", { currency: inv.currency }) : <span className="sr-only">{t("Amount {n}", { n: i + 1 })}</span>}
                    <input name={`amount${i}`} inputMode="decimal" defaultValue={Number.isFinite(l.amount) ? l.amount : ""} />
                  </label>
                </div>
              ))}
              <div className="row">
                <label className="field" style={{ flex: "1 1 120px" }}>
                  {t("Tax %")}
                  <input name="taxPercent" inputMode="decimal" defaultValue={inv.taxPercent} />
                </label>
                <label className="field" style={{ flex: "1 1 160px" }}>
                  {t("Due date")}
                  <input type="date" name="dueAt" defaultValue={inv.dueAt} />
                </label>
              </div>
              <label className="field">
                {t("Note on the invoice")} <span className="hint">{t("(optional)")}</span>
                <textarea name="notes" rows={2} defaultValue={inv.notes ?? ""} />
              </label>
              <div><button className="btn" type="submit">{t("Save draft")}</button></div>
            </ActionForm>
            <form action={deleteInvoice} style={{ marginTop: 14 }}>
              <input type="hidden" name="id" value={inv.id} />
              <HoldButton bad small>{t("Hold to delete draft")}</HoldButton>
            </form>
          </div>
        </section>
      )}
    </main>
  );
}
