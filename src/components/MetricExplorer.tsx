"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Metrics } from "@/lib/queries";
import type { Source } from "@/lib/db/schema";
import { useT } from "@/lib/i18n/client";
import { METRIC_LABELS, lowerIsBetter, metricKind, metricText, metricValue, type MetricKey } from "@/lib/exploration";
import { SOURCE_LABEL } from "@/lib/sources";
import { DataTable, type Col } from "./DataTable";
import { ExploreDialog } from "./ExploreDialog";
import { Select } from "./Select";

type Campaign = Metrics & { id: string; campaignName: string; source: Source; sub: string };
type Client = Metrics & { id: string; label: string; href: string };
type Props = { children: React.ReactNode; cur: Metrics; prev: Metrics; sources: (Metrics & { source: Source })[]; campaigns: Campaign[]; clients: Client[]; currency: string; from: string; to: string; campaignLimit: number };
const Context = createContext<((key: MetricKey) => void) | null>(null);

export function MetricTrigger({ metric, label }: { metric: string; label: string }) {
  const explore = useContext(Context);
  const t = useT();
  if (!explore || !(metric in METRIC_LABELS)) return null;
  return <button type="button" className="metric-trigger" aria-haspopup="dialog" aria-label={t("Explore {metric}", { metric: label })} title={t("Explore {metric}", { metric: label })} onClick={() => explore(metric as MetricKey)}><span aria-hidden>↗</span></button>;
}

export function MetricExplorer({ children, cur, prev, sources, campaigns, clients, currency, from, to, campaignLimit }: Props) {
  const t = useT();
  const query = useSearchParams();
  const [metric, setMetric] = useState<MetricKey>("spend");
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<"sources" | "clients" | "campaigns">("sources");
  const [source, setSource] = useState<Source | "">("");
  const requested = query.get("explore");
  useEffect(() => {
    if (requested === "campaigns") { setGroup("campaigns"); setOpen(true); }
  }, [requested]);
  const close = () => {
    setOpen(false);
    if (requested) {
      const url = new URL(window.location.href);
      url.searchParams.delete("explore");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
  };
  const defs = [metric, ...(["spend", "results", "cpr", "revenue", "roas"] as MetricKey[]).filter((key) => key !== metric)];
  const cols: Col[] = [
    { key: "label", label: t(group === "sources" ? "Source" : group === "clients" ? "Client" : "Campaign"), kind: "text", subKey: "sub", hrefKey: "href" },
    ...(group === "campaigns" ? [{ key: "source", label: t("Source"), kind: "source" } as Col] : []),
    ...defs.map((key): Col => ({ key, label: t(METRIC_LABELS[key]), kind: metricKind(key) })),
  ];
  const base = group === "sources" ? sources.map((s) => ({ ...s, id: s.source, label: t(SOURCE_LABEL[s.source]) }))
    : group === "clients" ? clients
    : campaigns.filter((c) => !source || c.source === source).map((c) => ({ ...c, label: c.campaignName }));
  const rows = base.map((r) => ({ ...r, ...Object.fromEntries(defs.map((key) => [key, metricValue(r, key)])) }));
  return (
    <Context.Provider value={(key) => { setMetric(key); setGroup("sources"); setSource(""); setOpen(true); }}>
      {children}
      <ExploreDialog open={open} title={t("Explore performance")} onClose={close}>
        <div className="explore-summary">
          <label className="stack"><span className="small muted">{t("Metric")}</span><Select value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)}>{Object.entries(METRIC_LABELS).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</Select></label>
          <div><span className="small muted">{t("This period")}</span><strong className="explore-value num">{metricText(cur, metric, currency)}</strong><span className="small muted" dir="ltr">{from} → {to}</span></div>
          <div><span className="small muted">{t("Previous period")}</span><strong className="explore-value num">{metricText(prev, metric, currency)}</strong></div>
        </div>
        <div className="between explore-controls">
          <div className="tabs" aria-label={t("Breakdown")}>
            {(["sources", ...(clients.length ? ["clients"] : []), "campaigns"] as const).map((key) => <button type="button" key={key} aria-pressed={group === key} className={group === key ? "active" : ""} onClick={() => { setGroup(key as typeof group); setSource(""); }}>{t(key === "sources" ? "By source" : key === "clients" ? "Clients" : "Campaigns")}</button>)}
          </div>
          {group === "campaigns" && <label className="row"><span className="small">{t("Source")}</span><Select value={source} onChange={(e) => setSource(e.target.value as Source | "")}><option value="">{t("All sources")}</option>{sources.map((s) => <option key={s.source} value={s.source}>{t(SOURCE_LABEL[s.source])}</option>)}</Select></label>}
        </div>
        {group === "campaigns" && campaigns.length >= campaignLimit && <p className="small muted explore-notice">{t("Showing up to {n} campaigns with the highest spend. Narrow the dashboard filters to explore more.", { n: campaignLimit })}</p>}
        <DataTable key={`${group}:${metric}:${source}`} title={t(group === "sources" ? "By source" : group === "clients" ? "Clients" : "Campaigns")} subtitle={t(group === "sources" ? "Choose a source to explore its campaigns." : group === "clients" ? "Choose a client to open their dashboard." : "Select 2–4 campaigns to compare.")} cols={cols} rows={rows} currency={currency} defaultSort={{ key: metric, dir: lowerIsBetter(metric) ? "asc" : "desc" }} comparison={group === "campaigns"} onRowOpen={group === "sources" ? (row) => { setSource(row.source); setGroup("campaigns"); } : undefined} exportName={`explore-${group}-${metric}-${from}-${to}`} />
      </ExploreDialog>
    </Context.Provider>
  );
}
