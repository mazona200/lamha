import { generateText } from "ai";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { AI_MODEL, checkAndLogAi } from "@/lib/analyst";
import { getSession } from "@/lib/auth";
import { clients, getDb, orgs } from "@/lib/db";
import { eventsBetween } from "@/lib/events";
import { change, safeDiv } from "@/lib/format";
import { RESULT_TYPES } from "@/lib/layout";
import { campaigns, totals } from "@/lib/queries";
import { addDays } from "@/lib/config";

export const maxDuration = 60;

// AI-written, client-ready summary of one client's period, for WhatsApp.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role === "client") return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const { clientSlug, from, to, lang } = (await req.json()) as { clientSlug: string; from: string; to: string; lang: "en" | "ar" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(to ?? "")) return NextResponse.json({ error: "Bad dates." }, { status: 400 });
  const db = getDb();
  const [client] = await db.select().from(clients).where(and(eq(clients.orgId, session.orgId), eq(clients.slug, clientSlug)));
  if (!client) return NextResponse.json({ error: "Unknown client." }, { status: 404 });
  if (!(await checkAndLogAi(session, "summary"))) return NextResponse.json({ error: "Hourly AI limit reached. Try again later." }, { status: 429 });
  const [org] = await db.select().from(orgs).where(eq(orgs.id, session.orgId));

  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const f = { orgId: session.orgId, clientIds: [client.id] };
  const [cur, prev, top] = await Promise.all([totals(from, to, f), totals(addDays(from, -days), addDays(from, -1), f), campaigns(from, to, f, 3)]);
  const r2 = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
  const facts = {
    client: client.name,
    period: { from, to },
    currency: org.currency,
    resultCountsAs: RESULT_TYPES.find((r) => r.key === client.resultType)?.label,
    spend: r2(cur.spend),
    spendChangePct: r2((change(cur.spend, prev.spend) ?? NaN) * 100),
    results: r2(cur.conversions),
    resultsChangePct: r2((change(cur.conversions, prev.conversions) ?? NaN) * 100),
    costPerResult: r2(safeDiv(cur.spend, cur.conversions)),
    costPerResultChangePct: r2((change(safeDiv(cur.spend, cur.conversions), safeDiv(prev.spend, prev.conversions)) ?? NaN) * 100),
    roas: cur.revenue > 0 ? r2(safeDiv(cur.revenue, cur.spend)) : null,
    ctrPct: r2(safeDiv(cur.clicks, cur.impressions) * 100),
    topCampaigns: top.map((c) => ({ name: c.campaignName, spend: r2(c.spend), results: r2(c.conversions) })),
    calendar: eventsBetween(from, to).map((e) => e.label),
  };
  const h = await headers();
  const url = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}/app/clients/${client.slug}`;

  let text: string;
  try {
    ({ text } = await generateText({
    model: AI_MODEL,
    maxOutputTokens: 500,
    system: `You write short WhatsApp performance updates that a marketing agency sends to its client. Use only the numbers given. Tone: warm, confident, professional. ${lang === "ar" ? "Write in Modern Standard Arabic." : "Write in English."} Format for WhatsApp: *bold* with single asterisks, 4–7 short lines, a few relevant emoji, no headings, no tables. Mention what improved, what to watch, and one next step. End with the dashboard link on its own line.`,
    prompt: `Facts (JSON): ${JSON.stringify(facts)}\nDashboard link: ${url}`,
    }));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const off = /credit card|billing|insufficient|credits/i.test(msg);
    return NextResponse.json({ error: off ? "AI isn’t switched on yet for this workspace." : "AI couldn’t write the summary just now." }, { status: 503 });
  }
  return NextResponse.json({ text });
}
