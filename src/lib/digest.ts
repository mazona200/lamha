import "server-only";
import { and, eq } from "drizzle-orm";
import { needsAttention } from "./attention";
import { addDays, BRAND, todayISO } from "./config";
import { clients, getDb, orgs, users } from "./db";
import { sendEmail } from "./email";
import { change, money, safeDiv } from "./format";
import { pacing } from "./pacing";
import { byClient, totals } from "./queries";
import { dateLocale, makeT, type Lang } from "./i18n";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const delta = (d: number | null) => (d == null ? "" : ` (${d > 0 ? "+" : "−"}${Math.round(Math.abs(d) * 100)}%)`);

// The morning summary: yesterday against the day before, what needs
// attention, and the biggest clients. `clientIds` limits it to a client login's client.
// Written in the recipient's language (`lang`; English when not given).
export async function buildDigest(opts: { orgId: number; name: string; clientIds?: number[]; origin: string; lang?: Lang }) {
  const lang = opts.lang ?? "en";
  const t = makeT(lang);
  const rtl = lang === "ar";
  const end = rtl ? "left" : "right";
  const db = getDb();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, opts.orgId));
  if (!org) throw new Error("Unknown workspace");
  const y = addDays(todayISO(org.timezone), -1);
  const y2 = addDays(y, -1);
  const f = { orgId: org.id, clientIds: opts.clientIds };
  const [cur, prev, pace, rows, [client]] = await Promise.all([
    totals(y, y, f),
    totals(y2, y2, f),
    pacing(org.id, org.timezone, opts.clientIds),
    opts.clientIds?.length === 1 ? Promise.resolve([]) : byClient({ key: "custom", label: "Yesterday", from: y, to: y, prevFrom: y2, prevTo: y2, days: 1 }, f),
    opts.clientIds?.length === 1 ? db.select().from(clients).where(and(eq(clients.id, opts.clientIds[0]), eq(clients.orgId, org.id))) : Promise.resolve([]),
  ]);
  const attention = await needsAttention({ orgId: org.id, timeZone: org.timezone, currency: org.currency, clientIds: opts.clientIds, pace, isClient: Boolean(client) }, t);
  const c = org.currency;
  const who = client?.name ?? org.name;
  const day = new Intl.DateTimeFormat(dateLocale(lang), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${y}T00:00:00Z`));
  const cpr = safeDiv(cur.spend, cur.conversions);
  const stats = [
    [t("Spend"), money(cur.spend, c, { compact: true }) + delta(change(cur.spend, prev.spend))],
    [t("Results"), cur.conversions.toLocaleString("en-US") + delta(change(cur.conversions, prev.conversions))],
    [t("Cost per result"), Number.isFinite(cpr) ? money(cpr, c) + delta(change(cpr, safeDiv(prev.spend, prev.conversions))) : "–"],
    ...(cur.revenue > 0 ? [[t("ROAS"), `${safeDiv(cur.revenue, cur.spend).toFixed(2)}×`]] : []),
  ];
  const top = rows.filter((r) => r.clientId != null).slice(0, 5);
  const link = `${opts.origin}${client ? `/app/clients/${client.slug}` : "/app"}`;
  const spent = { who, amount: money(cur.spend, c, { compact: true }), n: attention.length };
  const subject = !attention.length
    ? t("{who}: {amount} spent yesterday", spent)
    : attention.length === 1
      ? t("{who}: {amount} spent yesterday · 1 thing to check", spent)
      : t("{who}: {amount} spent yesterday · {n} things to check", spent);
  const first = opts.name.split(/\s+/)[0];
  const results = (n: number) => t("{n} results", { n: n.toLocaleString("en-US") });

  const text = [
    t("Good morning, {name}", { name: first }),
    ``,
    `${t("{who} on {day}", { who, day })}:`,
    ...stats.map(([l, v]) => `- ${l}: ${v}`),
    ``,
    attention.length ? `${t("Needs attention")}:` : t("Nothing needs attention."),
    ...attention.slice(0, 6).map((a) => `- ${a.client ? `${a.client}: ` : ""}${a.title}${a.detail ? ` (${a.detail})` : ""}`),
    ...(top.length ? [``, `${t("Biggest clients yesterday")}:`, ...top.map((r) => `- ${r.name}: ${money(r.spend, c, { compact: true })}, ${results(r.conversions)}`)] : []),
    ``,
    `${t("Open the dashboard")}: ${link}`,
  ].join("\n");

  const row = (l: string, v: string) => `<tr><td style="padding:6px 0;color:#5b5e70">${esc(l)}</td><td style="padding:6px 0;text-align:${end};font-weight:600">${esc(v)}</td></tr>`;
  const html = `<!doctype html><html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}"><body style="margin:0;background:#f3f4f9;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0b0c14">
<div style="max-width:560px;margin:0 auto;padding:28px 18px">
<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5b4bf0;font-weight:700">${esc(t("{brand} · morning summary", { brand: BRAND.name }))}</div>
<h1 style="font-size:22px;margin:6px 0 2px">${esc(t("Good morning, {name}", { name: first }))}</h1>
<p style="margin:0 0 18px;color:#5b5e70">${esc(t("{who} on {day}", { who, day }))}</p>
<div style="background:#fff;border-radius:14px;padding:14px 18px;border:1px solid #e6e8f0"><table style="width:100%;border-collapse:collapse;font-size:14px">${stats.map(([l, v]) => row(l, v)).join("")}</table></div>
<h2 style="font-size:15px;margin:22px 0 8px">${esc(attention.length ? t("Needs attention") : t("All clear — nothing needs attention"))}</h2>
${attention.length ? `<div style="background:#fff;border-radius:14px;padding:4px 18px;border:1px solid #e6e8f0">${attention.slice(0, 6).map((a) => `<div style="padding:10px 0;border-bottom:1px solid #f0f1f6;font-size:14px"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${a.tone === "bad" ? "#c0362c" : "#d48a00"};margin-${rtl ? "left" : "right"}:8px"></span>${a.client ? `<b>${esc(a.client)}:</b> ` : ""}${esc(a.title)}${a.detail ? `<div style="color:#6a6d7e;font-size:12.5px;margin:${rtl ? "2px 16px 0 0" : "2px 0 0 16px"}">${esc(a.detail)}</div>` : ""}</div>`).join("")}</div>` : ""}
${top.length ? `<h2 style="font-size:15px;margin:22px 0 8px">${esc(t("Biggest clients yesterday"))}</h2><div style="background:#fff;border-radius:14px;padding:4px 18px;border:1px solid #e6e8f0"><table style="width:100%;border-collapse:collapse;font-size:14px">${top.map((r) => row(r.name, `${money(r.spend, c, { compact: true })} · ${results(r.conversions)}`)).join("")}</table></div>` : ""}
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#5b4bf0;color:#fff;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:600;display:inline-block">${esc(t("Open the dashboard"))}</a></p>
<p style="font-size:12px;color:#8b8ea2">${esc(t("You get this because the morning summary is on in your {brand} account. Turn it off under Your account.", { brand: BRAND.name }))}</p>
</div></body></html>`;
  return { subject, html, text };
}

// After the daily sync: one email per person who switched the summary on.
export async function sendDigests(orgId: number, origin: string) {
  const db = getDb();
  const [org] = await db.select({ lang: orgs.lang }).from(orgs).where(eq(orgs.id, orgId));
  const people = await db.select().from(users).where(and(eq(users.orgId, orgId), eq(users.digest, true)));
  let sent = 0;
  for (const u of people) {
    try {
      const d = await buildDigest({ orgId, name: u.name, clientIds: u.role === "client" && u.clientId != null ? [u.clientId] : undefined, origin, lang: u.lang ?? org?.lang });
      if ((await sendEmail({ to: u.email, ...d })).sent) sent++;
    } catch {
      // One person's digest failing shouldn't stop the others.
    }
  }
  return sent;
}
