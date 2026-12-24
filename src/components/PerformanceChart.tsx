"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { metricText, selectionMetrics, selectionQuery } from "@/lib/exploration";
import type { Source } from "@/lib/db/schema";
import type { Widgets } from "@/lib/layout";
import { SOURCE_COLOR, SOURCE_LABEL, SourceIcon } from "@/lib/sources";
import { useDateLocale, useT } from "@/lib/i18n/client";

type Totals = { spend: number[]; conversions: number[]; revenue: number[]; clicks: number[]; impressions: number[] };
type Props = {
  days: string[];
  bySource: { source: Source; spend: number[]; conversions: number[] }[];
  cur: Totals;
  prev: Totals;
  currency: string;
  initialMode?: "spend" | "results" | "cpr" | "roas" | "ctr";
  // Drawing style: stacked by platform (spend/results), lines, glow area or daily bars.
  look?: Widgets["chart"];
  // MENA calendar (Ramadan, Eid, White Friday…) and the agency's notes.
  events?: { key: string; label: string; from: string; to: string; kind: "season" | "day" }[];
  notes?: { id: number; date: string; text: string; client?: string | null }[];
};

type Mode = "spend" | "results" | "cpr" | "roas" | "ctr";

const H = 260;
const PAD = { top: 10, right: 12, bottom: 28, left: 60 };
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const two = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

function niceMax(v: number) {
  if (!(v > 0)) return 1;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
}
const div = (a: number, b: number) => (b ? a / b : NaN);

// Rect with only the top corners rounded, anchored flat on the baseline.
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function PerformanceChart({ days, bySource, cur, prev, currency, initialMode = "spend", look = "platform", events = [], notes = [] }: Props) {
  const t = useT();
  const locale = useDateLocale();
  const label = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const [showCal, setShowCal] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState<number | null>(null);
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const anchor = useRef<number | null>(null);
  const dragged = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams();
  const hasRevenue = cur.revenue.some((v) => v > 0);
  const [mode, setMode] = useState<Mode>(initialMode === "roas" && !hasRevenue ? "spend" : initialMode);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tabs: { key: Mode; label: string }[] = [
    { key: "spend", label: t("Spend") },
    { key: "results", label: t("Results") },
    { key: "cpr", label: t("Cost / result") },
    ...(hasRevenue ? [{ key: "roas" as Mode, label: t("ROAS") }] : []),
    { key: "ctr", label: t("CTR") },
  ];

  const stacked = look === "platform" && (mode === "spend" || mode === "results");
  const bars = look === "bars";
  const series = useMemo(() => {
    if (stacked) {
      return bySource.map((s) => ({ key: s.source, label: t(SOURCE_LABEL[s.source]), color: SOURCE_COLOR[s.source], values: mode === "spend" ? s.spend : s.conversions }));
    }
    const calc = (t: Totals) =>
      days.map((_, i) =>
        mode === "spend" ? t.spend[i] : mode === "results" ? t.conversions[i] : mode === "cpr" ? div(t.spend[i], t.conversions[i]) : mode === "roas" ? div(t.revenue[i], t.spend[i]) : div(t.clicks[i], t.impressions[i]) * 100,
      );
    // Templates recolour the main series to their own accent.
    const now = { key: "cur", label: t("This period"), color: "var(--chart-1, var(--meta))", values: calc(cur) };
    return bars ? [now] : [now, { key: "prev", label: t("Previous period"), color: "var(--text-3)", values: calc(prev) }];
  }, [stacked, bars, bySource, mode, days, cur, prev, t]);

  const fmt = (v: number) => {
    if (!Number.isFinite(v)) return "–";
    if (mode === "spend") return `${currency} ${full.format(v)}`;
    if (mode === "results") return full.format(v);
    if (mode === "cpr") return `${currency} ${two.format(v)}`;
    if (mode === "roas") return `${two.format(v)}×`;
    return `${two.format(v)}%`;
  };

  const totals = days.map((_, i) => series.reduce((s, x) => s + (Number.isFinite(x.values[i]) ? x.values[i] : 0), 0));
  const maxVal = stacked ? Math.max(0, ...totals) : Math.max(0, ...series.flatMap((s) => s.values.filter(Number.isFinite)));
  const max = niceMax(maxVal);
  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const step = innerW / Math.max(days.length, 1);
  const barW = Math.max(2, Math.min(26, step * 0.68));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const cx = (i: number) => PAD.left + i * step + step / 2;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(innerW / 72)));

  const linePath = (vals: number[]) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (!Number.isFinite(v)) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${cx(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  // Filled area under each unbroken run of values (glow area style).
  const areaPath = (vals: number[]) => {
    let d = "";
    let run: number[] = [];
    const flush = () => {
      if (run.length > 1) d += `M${cx(run[0]).toFixed(1)},${y(0).toFixed(1)}${run.map((i) => `L${cx(i).toFixed(1)},${y(vals[i]).toFixed(1)}`).join("")}L${cx(run[run.length - 1]).toFixed(1)},${y(0).toFixed(1)}Z`;
      run = [];
    };
    vals.forEach((v, i) => (Number.isFinite(v) ? run.push(i) : flush()));
    flush();
    return d;
  };

  const indexAt = (e: React.PointerEvent<SVGSVGElement>, clamp = false) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) * width / box.width - PAD.left) / step);
    return clamp ? Math.max(0, Math.min(days.length - 1, i)) : i;
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const i = indexAt(e, anchor.current != null);
    setActive(i >= 0 && i < days.length ? i : null);
    if (anchor.current != null && e.pointerType === "mouse") {
      dragged.current = true;
      setSelection([anchor.current, i]);
    }
  };
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const i = indexAt(e);
    if (i < 0 || i >= days.length) return;
    anchor.current = i;
    dragged.current = false;
    setActive(i);
    if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (anchor.current == null) return;
    setSelection([anchor.current, e.pointerType === "mouse" ? indexAt(e, true) : anchor.current]);
    anchor.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const next = e.key === "ArrowRight" ? Math.min(days.length - 1, (active ?? -1) + 1) : Math.max(0, (active ?? days.length) - 1);
      setActive(next);
      if (e.shiftKey) setSelection((current) => [current?.[0] ?? active ?? next, next]);
    }
    else if (e.key === "Enter" || e.key === " ") { if (active != null) setSelection([active, active]); }
    else if (e.key === "Escape") { setActive(null); setSelection(null); anchor.current = null; e.stopPropagation(); }
    else return;
    e.preventDefault();
  };
  const tipX = active == null ? 0 : cx(active);
  const flip = tipX > width - 220;
  const selectedFrom = selection ? Math.min(...selection) : 0;
  const selectedTo = selection ? Math.max(...selection) : 0;
  const selected = selection ? selectionMetrics(cur, selectedFrom, selectedTo) : null;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="between">
        <div className="tabs" role="tablist" aria-label={t("Chart metric")}>
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={mode === t.key} onClick={() => setMode(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="legend">
          {series.map((s) => (
            <span key={s.key} className="chip">
              {stacked ? <SourceIcon s={s.key as Source} /> : <i className={bars ? "" : s.key === "prev" ? "dash" : "line"} style={{ background: s.color }} />}
              {s.label}
            </span>
          ))}
          {(events.length > 0 || notes.length > 0) && (
            <button type="button" className="chip-toggle" aria-pressed={showCal} onClick={() => setShowCal((v) => !v)} title={t("Ramadan, Eid, White Friday and your notes")}>
              ◆ {t("Calendar & notes")}
            </button>
          )}
        </div>
      </div>
      <p className="small muted chart-instructions">{t("Click a day or drag across dates to explore. Keyboard: arrows to move, Enter to select, Shift + arrows to select a range.")}</p>
      <div className="chart" ref={wrap}>
        <svg
          className="plot"
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="group"
          aria-label={t("{metric} per day. Use arrows to move and Enter to select.", { metric: tabs.find((x) => x.key === mode)?.label ?? "" })}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={() => { anchor.current = null; if (dragged.current) setSelection(null); }}
          // A finger lifting off fires pointerleave; keep the tapped day's tooltip until the chart loses focus.
          onPointerLeave={(e) => e.pointerType === "mouse" && anchor.current == null && setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          {showCal && (
            <g className="events" aria-hidden>
              {events.map((ev) => {
                const i0 = days.indexOf(ev.from);
                const i1 = days.indexOf(ev.to);
                if (i0 < 0 || i1 < 0) return null;
                const x0 = PAD.left + i0 * step;
                const w = (i1 - i0 + 1) * step;
                return ev.kind === "season" ? (
                  <g key={ev.key}>
                    <rect x={x0} y={PAD.top} width={w} height={innerH} className="ev-band" />
                    {w > 44 && <text x={x0 + 6} y={PAD.top + 13} className="ev-label">{ev.label}</text>}
                  </g>
                ) : (
                  <g key={ev.key}>
                    <line x1={x0 + step / 2} x2={x0 + step / 2} y1={PAD.top} y2={PAD.top + innerH} className="ev-line" />
                    <path d={`M${x0 + step / 2 - 4},${PAD.top} l4,5 l4,-5 Z`} className="ev-pin" />
                  </g>
                );
              })}
              {notes.map((n) => {
                const i = days.indexOf(n.date);
                if (i < 0) return null;
                return <circle key={`n${n.id}`} cx={PAD.left + i * step + step / 2} cy={PAD.top + innerH + 6} r={4} className="note-dot" />;
              })}
            </g>
          )}
          <g className="grid">
            {ticks.map((t) => (
              <line key={t} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            ))}
          </g>
          {selection && <rect className="chart-selection-band" x={PAD.left + selectedFrom * step} y={PAD.top} width={(selectedTo - selectedFrom + 1) * step} height={innerH} />}
          <g className="axis">
            {ticks.map((t) => (
              <text key={t} x={PAD.left - 10} y={y(t) + 4} textAnchor="end">
                {mode === "roas" ? `${compact.format(t)}×` : mode === "ctr" ? `${compact.format(t)}%` : compact.format(t)}
              </text>
            ))}
            {days.map((d, i) =>
              i % labelEvery === 0 ? (
                <text key={d} x={cx(i)} y={H - 8} textAnchor="middle">
                  {label(d)}
                </text>
              ) : null,
            )}
          </g>
          {stacked
            ? days.map((d, i) => {
                let acc = 0;
                const x = cx(i) - barW / 2;
                const segs = series.map((s) => ({ s, v: s.values[i] ?? 0 })).filter((p) => p.v > 0);
                return (
                  <g key={d} className={`col${active === i ? " active" : ""}`}>
                    {segs.map(({ s, v }, j) => {
                      const y0 = y(acc);
                      acc += v;
                      const y1 = y(acc);
                      const h = Math.max(0, y0 - y1 - (j > 0 ? 2 : 0));
                      return j === segs.length - 1 ? (
                        <path key={s.key} className="seg" d={topRounded(x, y1, barW, h, 4)} style={{ fill: s.color }} />
                      ) : (
                        <rect key={s.key} className="seg" x={x} y={y1} width={barW} height={h} style={{ fill: s.color }} />
                      );
                    })}
                  </g>
                );
              })
            : bars
              ? series[0].values.map((v, i) => {
                  if (!Number.isFinite(v) || v <= 0) return null;
                  const h = y(0) - y(v);
                  const last = i === days.length - 1;
                  return (
                    <path
                      key={days[i]}
                      className={`day-bar${active === i ? " active" : ""}`}
                      d={topRounded(cx(i) - barW / 2, y(v), barW, h, 4)}
                      style={{ fill: series[0].color, opacity: active === i || last ? 1 : 0.4 + (i / days.length) * 0.4 }}
                    />
                  );
                })
              : (
                <>
                  {look === "area" && <path d={areaPath(series[0].values)} className="area-fill" />}
                  {series
                    .slice()
                    .reverse()
                    .map((s) => (
                      <path
                        key={s.key}
                        d={linePath(s.values)}
                        fill="none"
                        className={`${look === "area" && s.key === "cur" ? "glow-line " : ""}${s.key === "prev" ? "" : "draw-line"}`}
                        pathLength={s.key === "prev" ? undefined : 1}
                        style={{ stroke: s.color }}
                        strokeWidth={look === "area" && s.key === "cur" ? 2.4 : 2}
                        strokeDasharray={s.key === "prev" ? "5 4" : undefined}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    ))}
                </>
              )}
          {active != null && (
            <>
              <line className="hairline" x1={tipX} x2={tipX} y1={PAD.top} y2={PAD.top + innerH} />
              {!stacked &&
                !bars &&
                series.map((s) =>
                  Number.isFinite(s.values[active]) ? (
                    <circle key={s.key} cx={tipX} cy={y(s.values[active])} r={4} style={{ fill: s.color, stroke: "var(--surface)" }} strokeWidth={2} />
                  ) : null,
                )}
            </>
          )}
        </svg>
        {active != null && (
          <div className="tooltip" style={{ top: 8, left: flip ? undefined : tipX + 14, right: flip ? width - tipX + 14 : undefined }}>
            <div className="t">{label(days[active])}</div>
            {showCal &&
              events
                .filter((e) => e.from <= days[active] && e.to >= days[active])
                .map((e) => (
                  <div key={e.key} className="tip-event">◆ {e.label}</div>
                ))}
            {showCal &&
              notes
                .filter((n) => n.date === days[active])
                .map((n) => (
                  <div key={n.id} className="tip-note">✎ {n.text}{n.client ? <span className="subtle"> · {n.client}</span> : null}</div>
                ))}
            {series.map((s) => (
              <div key={s.key} className="r">
                <span>
                  {stacked ? <SourceIcon s={s.key as Source} size={12} /> : <i className={s.key === "prev" ? "dash" : ""} style={{ background: s.color }} />}
                  {s.label}
                </span>
                <b>{fmt(s.values[active])}</b>
              </div>
            ))}
            {stacked && (
              <div className="r total">
                <span>{t("Total")}</span>
                <b>{fmt(totals[active])}</b>
              </div>
            )}
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">{active != null ? `${label(days[active])}: ${series.map((s) => `${s.label} ${fmt(s.values[active])}`).join("; ")}` : ""}</span>
      {selected && <section className="chart-selection" aria-label={t("Selected dates")}>
        <div className="between">
          <div><strong>{selectedFrom === selectedTo ? label(days[selectedFrom]) : `${label(days[selectedFrom])} – ${label(days[selectedTo])}`}</strong><p className="small muted">{t("Selected dates")}</p></div>
          <button type="button" className="btn secondary sm" onClick={() => setSelection(null)}>{t("Clear selection")}</button>
        </div>
        <dl className="selection-metrics">{(["spend", "results", "cpr", ...(hasRevenue ? ["roas" as const] : [])] as const).map((key) => <div key={key}><dt>{t(key === "spend" ? "Spend" : key === "results" ? "Results" : key === "cpr" ? "Cost / result" : "ROAS")}</dt><dd className="num">{metricText(selected, key, currency)}</dd></div>)}</dl>
        {notes.filter((n) => n.date >= days[selectedFrom] && n.date <= days[selectedTo]).map((n) => <p className="small" key={n.id}>✎ {label(n.date)} · {n.text}{n.client ? ` · ${n.client}` : ""}</p>)}
        <button type="button" className="btn sm" onClick={() => router.push(`${pathname}${selectionQuery(query.toString(), days[selectedFrom], days[selectedTo])}`)}>{t("View campaigns for selection")} <span aria-hidden>{t("→")}</span></button>
      </section>}
    </div>
  );
}
