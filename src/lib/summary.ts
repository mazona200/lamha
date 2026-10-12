import { change, count, money, ratio, safeDiv } from "./format";
import type { Metrics } from "./queries";

// Short plain-text performance summary for WhatsApp, in English and Arabic.
export function clientSummary(a: {
  client: string;
  from: string;
  to: string;
  cur: Metrics;
  prev: Metrics;
  currency: string;
  topCampaign?: string;
  url: string;
}) {
  const { cur, prev, currency } = a;
  const d = (x: number, y: number) => {
    const c = change(x, y);
    return c == null ? "" : ` (${c > 0 ? "▲" : "▼"}${Math.abs(c * 100).toFixed(0)}%)`;
  };
  const cpr = safeDiv(cur.spend, cur.conversions);
  const roas = safeDiv(cur.revenue, cur.spend);
  const hasRevenue = cur.revenue > 0;

  const en = [
    `📊 *${a.client}* — ${a.from} → ${a.to}`,
    `💰 Spend: ${money(cur.spend, currency)}${d(cur.spend, prev.spend)}`,
    `🎯 Results: ${count(cur.conversions)}${d(cur.conversions, prev.conversions)}`,
    `💵 Cost per result: ${money(cpr, currency)}${d(cpr, safeDiv(prev.spend, prev.conversions))}`,
    ...(hasRevenue ? [`📈 ROAS: ${ratio(roas)}`] : []),
    ...(a.topCampaign ? [`🏆 Top campaign: ${a.topCampaign}`] : []),
    `🔗 Full dashboard: ${a.url}`,
  ].join("\n");

  const ar = [
    `📊 *${a.client}* — من ${a.from} إلى ${a.to}`,
    `💰 الإنفاق الإعلاني: ${money(cur.spend, currency)}${d(cur.spend, prev.spend)}`,
    `🎯 النتائج: ${count(cur.conversions)}${d(cur.conversions, prev.conversions)}`,
    `💵 تكلفة النتيجة: ${money(cpr, currency)}${d(cpr, safeDiv(prev.spend, prev.conversions))}`,
    ...(hasRevenue ? [`📈 العائد على الإنفاق الإعلاني: ${ratio(roas)}`] : []),
    ...(a.topCampaign ? [`🏆 أفضل حملة: ${a.topCampaign}`] : []),
    `🔗 لوحة التحكم الكاملة: ${a.url}`,
  ].join("\n");

  return { en, ar };
}
