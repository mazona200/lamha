import "server-only";
import { tool } from "ai";
import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { addDays, BRAND, todayISO } from "./config";
import { aiRequests, clients, getDb, orgs, SOURCES, type Source } from "./db";
import { eventsBetween } from "./events";
import { change, safeDiv } from "./format";
import { RESULT_TYPES } from "./layout";
import { notesBetween, pacing } from "./pacing";
import { bySource, byClient, campaigns, daily, totals, type Filter, type Metrics, type Range } from "./queries";
import type { Session } from "./session";

export const AI_MODEL = process.env.AI_GATEWAY_MODEL ?? "anthropic/claude-sonnet-5.5";
const HOURLY_LIMIT = 30;

// Per-person hourly cap so one curious user can't drain the AI budget.
export async function checkAndLogAi(s: Session, kind: "analyst" | "summary") {
  const db = getDb();
  const [{ n }] = await db
    .select({ n: count() })
    .from(aiRequests)
    .where(and(eq(aiRequests.userId, s.userId), gte(aiRequests.at, new Date(Date.now() - 3600_000))));
  if (n >= HOURLY_LIMIT) return false;
  await db.insert(aiRequests).values({ orgId: s.orgId, userId: s.userId, kind });
  return true;
}

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");

function derive(m: Metrics) {
  const r = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
  return {
    spend: r(m.spend),
    results: r(m.conversions),
    costPerResult: r(safeDiv(m.spend, m.conversions)),
    revenue: r(m.revenue),
    roas: r(safeDiv(m.revenue, m.spend)),
    impressions: Math.round(m.impressions),
    clicks: Math.round(m.clicks),
    ctrPercent: r(safeDiv(m.clicks, m.impressions) * 100),
    cpc: r(safeDiv(m.spend, m.clicks)),
    cpm: r(safeDiv(m.spend, m.impressions) * 1000),
    leads: r(m.leads),
    purchases: r(m.purchases),
    conversations: r(m.messages),
  };
}

function rangeOf(from: string, to: string): Range {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  return { key: "custom", label: `${from} → ${to}`, from, to, days, prevTo: addDays(from, -1), prevFrom: addDays(from, -days) };
}

// Everything the analyst can see, already limited to the session's workspace
// and — for client logins — to their own client.
export async function analystContext(s: Session, pageClientSlug?: string) {
  const db = getDb();
  const [org] = await db.select().from(orgs).where(eq(orgs.id, s.orgId));
  const all = await db.select().from(clients).where(eq(clients.orgId, s.orgId));
  const locked = s.role === "client" ? all.find((c) => c.id === s.clientId) ?? null : null;
  const pageClient = locked ?? (pageClientSlug ? all.find((c) => c.slug === pageClientSlug) ?? null : null);
  const visible = locked ? [locked] : all;

  const resolveClient = (name?: string | null) => {
    if (locked) return locked; // client logins can only ever see their own client
    if (!name) return null;
    const n = name.trim().toLowerCase();
    return all.find((c) => c.name.toLowerCase() === n) ?? all.find((c) => c.name.toLowerCase().includes(n)) ?? null;
  };
  const filterFor = (clientName?: string | null, source?: string | null): Filter | { error: string } => {
    const c = resolveClient(clientName);
    if (clientName && !c) return { error: `No client called "${clientName}". Use listClients.` };
    const src = source && (SOURCES as readonly string[]).includes(source) ? [source as Source] : undefined;
    return { orgId: s.orgId, clientIds: c ? [c.id] : undefined, sources: src };
  };
  const clientArg = z.string().optional().describe("Client name; omit for all clients");
  const sourceArg = z.enum(SOURCES).optional().describe("Limit to one source/platform");

  const tools = {
    listClients: tool({
      description: "List the clients you can report on, with what counts as a 'result' for each and their monthly budget.",
      inputSchema: z.object({}),
      execute: async () =>
        visible.map((c) => ({
          name: c.name,
          resultCountsAs: RESULT_TYPES.find((r) => r.key === c.resultType)?.label,
          monthlyBudget: c.monthlyBudget,
        })),
    }),
    getMetrics: tool({
      description: "Totals for a date range (spend, results, cost per result, revenue, ROAS, CTR, CPC, CPM…), with the same-length previous period and % change.",
      inputSchema: z.object({ from: iso, to: iso, client: clientArg, source: sourceArg }),
      execute: async ({ from, to, client, source }) => {
        const f = filterFor(client, source);
        if ("error" in f) return f;
        const r = rangeOf(from, to);
        const [cur, prev] = await Promise.all([totals(from, to, f), totals(r.prevFrom, r.prevTo, f)]);
        const c = derive(cur);
        const p = derive(prev);
        const pct = (a: number | null, b: number | null) => (a == null || b == null ? null : change(a, b) == null ? null : Math.round(change(a, b)! * 1000) / 10);
        return {
          period: { from, to },
          previousPeriod: { from: r.prevFrom, to: r.prevTo },
          current: c,
          previous: p,
          changePercent: Object.fromEntries(Object.keys(c).map((k) => [k, pct(c[k as keyof typeof c], p[k as keyof typeof p])])),
        };
      },
    }),
    getBreakdown: tool({
      description: "Break a date range down by client, by source (platform) or by campaign, sorted by spend.",
      inputSchema: z.object({ from: iso, to: iso, by: z.enum(["client", "source", "campaign"]), client: clientArg, limit: z.number().int().min(1).max(30).optional() }),
      execute: async ({ from, to, by, client, limit = 10 }) => {
        const f = filterFor(client, null);
        if ("error" in f) return f;
        if (by === "client") {
          if (locked) return { error: "Only your own client is available." };
          const rows = await byClient(rangeOf(from, to), f);
          return rows.slice(0, limit).map((r) => ({ client: r.name, ...derive(r), previousSpend: Math.round(r.prevSpend), sources: r.sources }));
        }
        if (by === "source") return (await bySource(from, to, f)).slice(0, limit).map((r) => ({ source: r.source, ...derive(r) }));
        const rows = await campaigns(from, to, f, limit);
        const names = new Map(all.map((c) => [c.id, c.name]));
        return rows.map((r) => ({ campaign: r.campaignName, client: names.get(r.clientId ?? -1) ?? null, source: r.source, ...derive(r) }));
      },
    }),
    getDaily: tool({
      description: "Day-by-day spend, results and cost per result for a date range (max 120 days). Use for trends, spikes and drops.",
      inputSchema: z.object({ from: iso, to: iso, client: clientArg, source: sourceArg }),
      execute: async ({ from, to, client, source }) => {
        const f = filterFor(client, source);
        if ("error" in f) return f;
        const start = Date.parse(to) - Date.parse(from) > 119 * 86_400_000 ? addDays(to, -119) : from;
        return (await daily(start, to, f)).map((d) => ({
          date: d.date,
          spend: Math.round(d.spend),
          results: Math.round(d.conversions),
          costPerResult: Number.isFinite(safeDiv(d.spend, d.conversions)) ? Math.round(safeDiv(d.spend, d.conversions) * 100) / 100 : null,
        }));
      },
    }),
    getContext: tool({
      description: "Calendar events (Ramadan, Eid, White Friday…), the agency's notes, and month-to-date budget pacing for a date range.",
      inputSchema: z.object({ from: iso, to: iso, client: clientArg }),
      execute: async ({ from, to, client }) => {
        const c = resolveClient(client);
        const [notes, pace] = await Promise.all([
          notesBetween(s.orgId, from, to, { clientId: c?.id, isClient: s.role === "client" }),
          pacing(s.orgId, org.timezone, c ? [c.id] : locked ? [locked.id] : undefined),
        ]);
        return {
          events: eventsBetween(from, to).map((e) => ({ name: e.label, from: e.from, to: e.to })),
          notes: notes.map((n) => ({ date: n.date, note: n.text, client: n.client })),
          budgetPacing: pace.map((p) => ({ client: p.name, budget: Math.round(p.budget), spentThisMonth: Math.round(p.spent), forecast: Math.round(p.forecast), status: p.status })),
        };
      },
    }),
  };

  const today = todayISO(org.timezone);
  const scope = locked
    ? `You are talking to a login for the client "${locked.name}". Only their data exists for you; never mention other clients or the agency's other work.`
    : pageClient
      ? `The user is looking at the client "${pageClient.name}". Assume questions are about that client unless they name another or ask about all clients.`
      : `The user is on the agency overview covering all clients.`;

  const system = `You are the analytics assistant inside ${BRAND.name}, an ad-reporting tool for marketing agencies.
Workspace: ${org.name}. Reporting currency: ${org.currency} (all money is already converted to it). Today is ${today} (${org.timezone}).
${scope}

How to work:
- Always fetch numbers with the tools before answering. Never guess or invent figures. If the data can't answer the question (e.g. creative, audience or placement details), say so plainly.
- "Results" use each client's own definition (purchases, leads, conversations or all conversions) — mention which when it matters.
- Default to the last 30 days ending today when no dates are given. Ramadan, Eid and other events are available from getContext — use them to explain seasonal swings.
- Reply in the same language as the user's message (Arabic or English). Use Egyptian/Gulf-neutral Modern Standard Arabic.
- Be brief: a one-sentence answer first, then 2–5 short bullet points with the key numbers (with ${org.currency} and % changes), then at most one practical next step.
- Use **bold** for the key figure. No tables, no headings.`;

  return { tools, system, org, pageClient: pageClient ?? locked };
}
