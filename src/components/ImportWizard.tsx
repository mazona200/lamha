"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { SourceIcon } from "@/lib/sources";
import type { Marketplace } from "@/lib/db";
import { Select } from "./Select";

type Field = "date" | "endDate" | "campaign" | "spend" | "impressions" | "clicks" | "orders" | "revenue" | "currency" | "client";
type Mapping = Partial<Record<Field, number>>;
type Preview = {
  marketplace: Marketplace | null;
  headers: string[];
  mapping: Mapping;
  sample: string[][];
  rowCount: number;
  totals: { spend: number; orders: number; revenue: number };
  dateRange: { from: string; to: string } | null;
};
type Done = { imported: number; accounts: number; clients: string[]; errors: string[]; skipped: number };

const FIELD_ORDER: { f: Field; label: string; hint?: string }[] = [
  { f: "date", label: "Date" },
  { f: "endDate", label: "End date", hint: "Only if each row covers a period" },
  { f: "campaign", label: "Campaign" },
  { f: "spend", label: "Ad spend" },
  { f: "orders", label: "Orders" },
  { f: "revenue", label: "Sales" },
  { f: "impressions", label: "Impressions" },
  { f: "clicks", label: "Clicks" },
  { f: "currency", label: "Currency" },
  { f: "client", label: "Client / restaurant", hint: "If one file covers several clients" },
];

const MARKETS: { key: Marketplace; label: string }[] = [
  { key: "talabat", label: "Talabat" },
  { key: "hungerstation", label: "HungerStation" },
  { key: "noonminutes", label: "Noon Minutes" },
];

export function ImportWizard({
  clients,
  currencies,
  defaultCurrency,
  today,
}: {
  clients: { id: number; name: string }[];
  currencies: string[];
  defaultCurrency: string;
  today: string;
}) {
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [market, setMarket] = useState<Marketplace | "">("");
  const [clientId, setClientId] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setDone(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  async function choose(f: File | null) {
    setDone(null);
    setError(null);
    setPreview(null);
    setFile(f);
    if (!f) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("mode", "preview");
      fd.set("file", f);
      const res = await fetch("/api/import", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setPreview(body);
      setMapping(body.mapping);
      setMarket(body.marketplace ?? "");
      setFrom(body.dateRange?.from ?? "");
      setTo(body.dateRange?.to ?? "");
    } catch (e: any) {
      setError(e.message || "That file couldn't be read.");
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    if (!file || !preview) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("mode", "import");
      fd.set("file", file);
      fd.set("marketplace", market);
      fd.set("mapping", JSON.stringify(mapping));
      fd.set("currency", currency);
      if (clientId) fd.set("clientId", clientId);
      if (mapping.date === undefined) {
        fd.set("from", from);
        fd.set("to", to);
      }
      const res = await fetch("/api/import", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setDone(body);
    } catch (e: any) {
      setError(e.message || "The import didn't go through.");
    } finally {
      setBusy(false);
    }
  }

  const num = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
  const hasClientColumn = mapping.client !== undefined;
  const noNumbers = mapping.spend === undefined && mapping.orders === undefined && mapping.revenue === undefined;
  const ready = Boolean(market) && !noNumbers && (hasClientColumn || clientId) && (mapping.date !== undefined || (from && to));

  if (done) {
    return (
      <section className="card">
        <div className="card-body stack">
          <div className="notice ok" role="status" style={{ display: "block" }}>
            {t("Imported {n} daily rows for {clients}.", { n: num(done.imported), clients: done.clients.join(", ") })}
            {done.skipped > 0 && <> {t("{n} rows had no numbers and were skipped.", { n: done.skipped })}</>}
          </div>
          {done.errors.length > 0 && (
            <ul className="small" style={{ margin: 0, paddingInlineStart: 18 }}>
              {done.errors.map((e) => <li key={e}>{t(e)}</li>)}
            </ul>
          )}
          <p className="small muted">{t("It’s in every report straight away. Importing the same dates again replaces them, so it’s safe to re-upload.")}</p>
          <div className="row">
            <Link className="btn" href="/app/delivery">{t("See the delivery view")}</Link>
            <button className="btn secondary" type="button" onClick={reset}>{t("Import another file")}</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{t("Import a report")}</h2>
          <div className="sub">{t("Download the performance report from the advertiser portal (CSV or Excel) and drop it here.")}</div>
        </div>
      </div>
      <div className="card-body stack">
        <label className="field">
          {t("Report file")}
          <input ref={fileRef} type="file" accept=".csv,.xlsx,text/csv" onChange={(e) => choose(e.target.files?.[0] ?? null)} disabled={busy} />
        </label>
        {busy && !preview && <p className="small muted" role="status">{t("Reading the file…")}</p>}
        {error && <div className="notice err" role="status" style={{ display: "block" }}>{t(error)}</div>}

        {preview && (
          <>
            <div className="row">
              <label className="field" style={{ flex: "1 1 200px" }}>
                {t("Platform")}
                <Select value={market} onChange={(e) => setMarket(e.target.value as Marketplace)}>
                  <option value="" disabled>{t("Choose…")}</option>
                  {MARKETS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </Select>
              </label>
              <label className="field" style={{ flex: "1 1 200px" }}>
                <span>{t("Client")} {hasClientColumn && <span className="hint">{t("(optional — the file has a client column)")}</span>}</span>
                <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
                  <option value="">{hasClientColumn ? t("Use the client column") : t("Choose…")}</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </label>
              <label className="field" style={{ flex: "0 1 120px" }}>
                {t("Currency")}
                <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {currencies.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </label>
            </div>

            <div>
              <h3 style={{ margin: "0 0 6px" }}>{t("Check the columns")}</h3>
              <p className="small muted" style={{ margin: "0 0 8px" }}>
                {t("We matched these by name. Change any that look wrong.")} {t("{n} rows found.", { n: num(preview.rowCount) })}
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t("We need")}</th>
                      <th scope="col">{t("Column in your file")}</th>
                      <th scope="col">{t("First rows")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {FIELD_ORDER.map(({ f, label, hint }) => (
                      <tr key={f}>
                        <td>
                          {t(label)}
                          {hint && <div className="cell-sub">{t(hint)}</div>}
                        </td>
                        <td>
                          <Select
                            aria-label={t(label)}
                            value={mapping[f] ?? ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              setMapping((m) => {
                                const next = { ...m };
                                if (v === "") delete next[f];
                                else next[f] = Number(v);
                                return next;
                              });
                            }}
                          >
                            <option value="">{t("— not in the file —")}</option>
                            {preview.headers.map((h, i) => <option key={i} value={i}>{h || `(${i + 1})`}</option>)}
                          </Select>
                        </td>
                        <td className="small muted">
                          {mapping[f] !== undefined ? preview.sample.slice(0, 3).map((r) => r[mapping[f]!] ?? "").filter(Boolean).join(" · ") : "–"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {mapping.date === undefined && (
              <div className="row">
                <p className="small muted" style={{ flexBasis: "100%", margin: 0 }}>
                  {t("No date column, so choose the period this report covers. It’s spread evenly across its days.")}
                </p>
                <label className="field" style={{ flex: "1 1 150px" }}>
                  {t("From")}
                  <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
                </label>
                <label className="field" style={{ flex: "1 1 150px" }}>
                  {t("To")}
                  <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
                </label>
              </div>
            )}

            <div className="small muted">
              {t("In this file:")}{" "}
              {[
                mapping.spend !== undefined && `${t("Ad spend")} ${num(preview.totals.spend)}`,
                mapping.orders !== undefined && `${t("Orders")} ${num(preview.totals.orders)}`,
                mapping.revenue !== undefined && `${t("Sales")} ${num(preview.totals.revenue)}`,
                preview.dateRange && `${preview.dateRange.from} → ${preview.dateRange.to}`,
              ].filter(Boolean).join(" · ") || "–"}
            </div>

            <div className="row" style={{ alignItems: "center" }}>
              <button className="btn" type="button" onClick={run} disabled={busy || !ready}>
                {market && <SourceIcon s={market} size={14} />}
                {busy ? t("Importing…") : t("Import")}
              </button>
              <button className="btn ghost" type="button" onClick={reset} disabled={busy}>{t("Start over")}</button>
              {!ready && <span className="small muted">{noNumbers ? t("Pick at least one of ad spend, orders or sales.") : !market ? t("Choose the platform.") : t("Choose a client.")}</span>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
