"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Source } from "@/lib/db/schema";
import { SOURCE_LABEL, SOURCE_ORDER, SourceIcon, SourceIcons } from "@/lib/sources";
import { IconDownload, IconSearch } from "./icons";
import { useDateLocale, useT } from "@/lib/i18n/client";
import type { T } from "@/lib/i18n";

export type Col = {
  key: string;
  label: string;
  kind: "text" | "date" | "money" | "count" | "pct" | "ratio" | "source" | "sources" | "spark" | "share" | "delta";
  // For "text" and "date": link target and a muted second line.
  hrefKey?: string;
  subKey?: string;
  // For "delta": lower is better (costs).
  invert?: boolean;
  // Show "–" instead of 0 (e.g. revenue for lead campaigns).
  blankZero?: boolean;
};

type Row = Record<string, any>;

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const two = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ok = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
// "2026-10-13" → "Tue 13 Oct". Values stay ISO so the column sorts by date.
const dayFormat = (locale: string) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function Spark({ values }: { values: number[] }) {
  if (!values?.length) return null;
  const max = Math.max(...values, 0);
  const w = 80;
  const h = 22;
  const bw = w / values.length;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden style={{ display: "block" }}>
      {values.map((v, i) => {
        const bh = max ? Math.max(v > 0 ? 1.5 : 0, (v / max) * h) : 0;
        return <rect key={i} x={i * bw + 0.5} y={h - bh} width={Math.max(1, bw - 1)} height={bh} rx={0.5} fill="var(--accent)" opacity={0.75} />;
      })}
    </svg>
  );
}

function cell(col: Col, row: Row, currency: string, dayLabel: Intl.DateTimeFormat, t: T) {
  const v = row[col.key];
  if (col.blankZero && v === 0) return <span className="subtle">–</span>;
  switch (col.kind) {
    case "money":
      return ok(v) ? `${currency} ${Math.abs(v) < 100 ? two.format(v) : whole.format(v)}` : "–";
    case "count":
      return ok(v) ? whole.format(v) : "–";
    case "pct":
      return ok(v) ? `${(v * 100).toFixed(2)}%` : "–";
    case "ratio":
      return ok(v) && v > 0 ? `${v.toFixed(2)}×` : "–";
    case "delta": {
      if (!ok(v)) return <span className="subtle">–</span>;
      const good = col.invert ? v < 0 : v > 0;
      return (
        <span className={`delta ${Math.abs(v) < 0.005 ? "" : good ? "good" : "bad"}`}>
          {v > 0 ? "↑" : v < 0 ? "↓" : ""}
          {Math.abs(v * 100).toFixed(0)}%
        </span>
      );
    }
    case "share":
      return (
        <span className="share">
          {ok(v) ? `${(v * 100).toFixed(0)}%` : "–"}
          <span className="bar" aria-hidden>
            <span style={{ width: `${ok(v) ? Math.round(v * 100) : 0}%` }} />
          </span>
        </span>
      );
    case "source":
      return (
        <span className="chip">
          {SOURCE_LABEL[v as Source] && <SourceIcon s={v as Source} />}
          {SOURCE_LABEL[v as Source] ? t(SOURCE_LABEL[v as Source]) : v}
        </span>
      );
    case "sources": {
      const list = SOURCE_ORDER.filter((s) => (v as Source[])?.includes(s));
      return <SourceIcons list={list} t={t} />;
    }
    case "spark":
      return <Spark values={v} />;
    default: {
      const href = col.hrefKey ? row[col.hrefKey] : null;
      const text = col.kind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? dayLabel.format(new Date(`${v}T00:00:00Z`)) : v;
      const main = href ? (
        <Link className="strong" href={href}>
          {text}
        </Link>
      ) : (
        text
      );
      return (
        <div className="truncate" title={String(v ?? "")}>
          {main}
          {col.subKey && row[col.subKey] && <div className="cell-sub">{row[col.subKey]}</div>}
        </div>
      );
    }
  }
}

const numeric = (k: Col["kind"]) => !["text", "date", "source", "sources", "spark"].includes(k);

export function DataTable({
  title,
  subtitle,
  cols,
  rows,
  footer,
  currency,
  defaultSort,
  pageSize = 25,
  searchable = true,
  exportName,
}: {
  title: string;
  subtitle?: string;
  cols: Col[];
  rows: Row[];
  footer?: Row;
  currency: string;
  defaultSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number;
  searchable?: boolean;
  exportName?: string;
}) {
  const t = useT();
  const locale = useDateLocale();
  const dayLabel = useMemo(() => dayFormat(locale), [locale]);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(defaultSort ?? { key: cols[0].key, dir: "asc" as const });
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const textKeys = cols.filter((c) => c.kind === "text").flatMap((c) => [c.key, c.subKey].filter(Boolean) as string[]);
    const needle = q.trim().toLowerCase();
    const list = needle ? rows.filter((r) => textKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(needle))) : rows.slice();
    const dir = sort.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const x = a[sort.key];
      const y = b[sort.key];
      const xn = typeof x === "number" && Number.isFinite(x);
      const yn = typeof y === "number" && Number.isFinite(y);
      if (xn && yn) return (x - y) * dir;
      if (xn !== yn) return xn ? -1 : 1; // blanks always last
      return String(x ?? "").localeCompare(String(y ?? "")) * dir;
    });
    return list;
  }, [rows, cols, q, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const shown = filtered.slice(page * pageSize, page * pageSize + pageSize);

  const exportCsv = () => {
    const exportable = cols.filter((c) => c.kind !== "spark");
    const esc = (v: unknown) => {
      const s = Array.isArray(v) ? v.join(" ") : v == null || (typeof v === "number" && !Number.isFinite(v)) ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [exportable.map((c) => esc(c.kind === "money" ? `${c.label} (${currency})` : c.label)).join(",")];
    for (const r of filtered) lines.push(exportable.map((c) => esc(r[c.key])).join(","));
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exportName ?? title.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <div className="sub">{subtitle}</div>}
        </div>
        <div className="table-tools">
          {searchable && rows.length > 8 && (
            <label style={{ position: "relative" }}>
              <span className="sr-only">{t("Search {title}", { title })}</span>
              <input
                type="search"
                placeholder={t("Search…")}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                style={{ paddingInlineStart: 30, width: 200 }}
              />
              <IconSearch className="subtle" />
            </label>
          )}
          <button className="btn secondary sm" type="button" onClick={exportCsv}>
            <IconDownload />
            {t("Export CSV")}
          </button>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {cols.map((c) => {
                const active = sort.key === c.key;
                const sortable = c.kind !== "spark" && c.kind !== "sources";
                return (
                  <th
                    key={c.key}
                    className={numeric(c.kind) ? "r" : undefined}
                    aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                    scope="col"
                  >
                    {sortable ? (
                      <button
                        type="button"
                        className="sort"
                        onClick={() => {
                          setSort(active ? { key: c.key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: numeric(c.kind) ? "desc" : "asc" });
                          setPage(0);
                        }}
                      >
                        {c.label}
                        <span aria-hidden style={{ opacity: active ? 1 : 0.25 }}>{active && sort.dir === "asc" ? "↑" : "↓"}</span>
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.id ?? i}>
                {cols.map((c) => (
                  <td key={c.key} className={numeric(c.kind) ? "r" : undefined}>
                    {cell(c, r, currency, dayLabel, t)}
                  </td>
                ))}
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={cols.length} className="subtle" style={{ textAlign: "center", padding: 28 }}>
                  {q ? t("Nothing matches your search.") : t("No data for this period.")}
                </td>
              </tr>
            )}
          </tbody>
          {footer && shown.length > 0 && (
            <tfoot>
              <tr>
                {cols.map((c) => (
                  <td key={c.key} className={numeric(c.kind) ? "r" : undefined}>
                    {footer[c.key] === undefined ? "" : cell(c, footer, currency, dayLabel, t)}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          <span>
            {t("{from}–{to} of {total}", { from: page * pageSize + 1, to: Math.min(filtered.length, (page + 1) * pageSize), total: filtered.length })}
          </span>
          <button className="btn secondary sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            {t("Previous")}
          </button>
          <button className="btn secondary sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
            {t("Next")}
          </button>
        </div>
      )}
    </section>
  );
}
