import "server-only";
import { and, eq, like, or, isNotNull } from "drizzle-orm";
import { addDays } from "./config";
import { clients, getDb, invoices, orgs, type InvoiceLine } from "./db";
import { money } from "./format";
import { dateLocale, makeT, type Lang, type T } from "./i18n";
import { totals } from "./queries";

export const invoiceTotals = (lines: InvoiceLine[], taxPercent: number) => {
  const subtotal = lines.reduce((s, l) => s + (Number.isFinite(l.amount) ? l.amount : 0), 0);
  const tax = Math.round(subtotal * taxPercent) / 100;
  return { subtotal, tax, total: subtotal + tax };
};

const monthName = (ym: string, lang: Lang = "en") => new Intl.DateTimeFormat(dateLocale(lang), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
const lastDay = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
};

// INV-2026-0001, INV-2026-0002… per workspace and year.
async function nextNumbers(orgId: number, year: string, count: number) {
  const used = await getDb().select({ number: invoices.number }).from(invoices).where(and(eq(invoices.orgId, orgId), like(invoices.number, `INV-${year}-%`)));
  let n = used.reduce((m, r) => Math.max(m, Number(r.number.split("-")[2]) || 0), 0);
  return Array.from({ length: count }, () => `INV-${year}-${String(++n).padStart(4, "0")}`);
}

// Draft invoices for one month: the retainer plus % of that month's ad spend,
// for every client with fees set. Clients already invoiced for the month are skipped.
// The line labels are saved with the invoice, so they're written in the
// language of whoever creates the drafts (`t`); `lang` sets the month name and
// defaults to the language `t` speaks.
const RETAINER_LINE = "Monthly retainer — {month}";
export async function draftMonth(
  orgId: number,
  ym: string,
  t: T = makeT("en"),
  lang: Lang = t(RETAINER_LINE) === RETAINER_LINE ? "en" : "ar",
) {
  const db = getDb();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId));
  if (!org) throw new Error("Unknown workspace");
  const from = `${ym}-01`;
  const to = lastDay(ym);
  const [list, existing] = await Promise.all([
    db.select().from(clients).where(and(eq(clients.orgId, orgId), or(isNotNull(clients.monthlyFee), isNotNull(clients.feePercent)))),
    db.select({ clientId: invoices.clientId }).from(invoices).where(and(eq(invoices.orgId, orgId), eq(invoices.periodFrom, from))),
  ]);
  const todo = list.filter((c) => !existing.some((e) => e.clientId === c.id));
  const drafts: { clientId: number; clientName: string; lines: InvoiceLine[] }[] = [];
  for (const c of todo) {
    const lines: InvoiceLine[] = [];
    if (c.monthlyFee) lines.push({ label: t(RETAINER_LINE, { month: monthName(ym, lang) }), amount: c.monthlyFee });
    if (c.feePercent) {
      const spend = (await totals(from, to, { orgId, clientIds: [c.id] })).spend;
      if (spend > 0) lines.push({ label: t("Media management: {pct}% of {spend} ad spend — {month}", { pct: c.feePercent, spend: money(spend, org.currency), month: monthName(ym, lang) }), amount: Math.round(spend * c.feePercent) / 100 });
    }
    if (lines.length) drafts.push({ clientId: c.id, clientName: c.name, lines });
  }
  if (!drafts.length) return [];
  const numbers = await nextNumbers(orgId, ym.slice(0, 4), drafts.length);
  const taxPercent = org.billing?.taxPercent ?? 0;
  const issued = addDays(to, 1);
  const due = addDays(issued, org.billing?.dueDays ?? 14);
  return db
    .insert(invoices)
    .values(
      drafts.map((d, i) => ({
        orgId,
        clientId: d.clientId,
        clientName: d.clientName,
        number: numbers[i],
        periodFrom: from,
        periodTo: to,
        currency: org.currency,
        lines: d.lines,
        taxPercent,
        total: invoiceTotals(d.lines, taxPercent).total,
        issuedAt: issued,
        dueAt: due,
      })),
    )
    .returning({ id: invoices.id });
}
