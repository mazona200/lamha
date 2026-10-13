import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { DataTable } from "@/components/DataTable";
import { getOrg, requireAdmin } from "@/lib/auth";
import { todayISO } from "@/lib/config";
import { getDb, invoices } from "@/lib/db";
import { createMonthInvoices } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoices" };

const STATUS = { draft: "Draft", sent: "Sent", paid: "Paid" } as const;

export default async function Invoices() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const list = await getDb().select().from(invoices).where(eq(invoices.orgId, org.id)).orderBy(desc(invoices.issuedAt), desc(invoices.number));
  const today = todayISO(org.timezone);
  const [y, m] = today.split("-").map(Number);
  const lastMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const outstanding = list.filter((i) => i.status === "sent").reduce((sum, i) => sum + i.total, 0);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">Money</span>
          <h1>Invoices</h1>
          <p className="muted small">Built from each client’s retainer and % of ad spend (set in Client settings). {outstanding > 0 && <b>Waiting to be paid: {new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(outstanding)} {org.currency}.</b>}</p>
        </div>
      </div>

      {!org.billing?.legalName && (
        <div className="notice warn">Add your company name, address and bank details in <Link href="/app/settings#billing">Settings → Billing details</Link> so they print on every invoice.</div>
      )}

      <section className="card">
        <div className="card-head"><h2>Create invoices for a month</h2></div>
        <div className="card-body">
          <ActionForm action={createMonthInvoices}>
            <label className="field">
              Month
              <input type="month" name="month" defaultValue={lastMonth} max={today.slice(0, 7)} required />
            </label>
            <button className="btn" type="submit">Create drafts</button>
          </ActionForm>
        </div>
      </section>

      <DataTable
        title="All invoices"
        subtitle={`${list.length} invoice${list.length === 1 ? "" : "s"}`}
        currency={org.currency}
        defaultSort={{ key: "issuedAt", dir: "desc" }}
        exportName="invoices"
        cols={[
          { key: "number", label: "Invoice", kind: "text", hrefKey: "href", subKey: "status" },
          { key: "clientName", label: "Client", kind: "text" },
          { key: "issuedAt", label: "Issued", kind: "date" },
          { key: "dueAt", label: "Due", kind: "date" },
          { key: "total", label: "Total", kind: "money" },
        ]}
        rows={list.map((i) => ({ ...i, href: `/app/invoices/${i.id}`, status: STATUS[i.status] }))}
      />
    </main>
  );
}
