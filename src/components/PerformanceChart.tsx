"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Source } from "@/lib/db/schema";
import { SOURCE_COLOR, SOURCE_LABEL } from "@/lib/sources";

type Totals = { spend: number[]; conversions: number[]; revenue: number[]; clicks: number[]; impressions: number[] };
type Props = {
  days: string[];
  bySource: { source: Source; spend: number[]; conversions: number[] }[];
  cur: Totals;
  prev: Totals;
  currency: string;
  initialMode?: "spend" | "results" | "cpr" | "roas" | "ctr";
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
const label = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const div = (a: number, b: number) => (b ? a / b : NaN);

// Rect with only the top corners rounded, anchored flat on the baseline.
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function PerformanceChart({ days, bySource, cur, prev, currency, initialMode = "spend" }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState<number | null>(null);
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
    { key: "spend", label: "Spend" },
    { key: "results", label: "Results" },
    { key: "cpr", label: "Cost / result" },
    ...(hasRevenue ? [{ key: "roas" as Mode, label: "ROAS" }] : []),
    { key: "ctr", label: "CTR" },
  ];

  const stacked = mode === "spend" || mode === "results";
  const series = useMemo(() => {
    if (stacked) {
      return bySource.map((s) => ({ key: s.source, label: SOURCE_LABEL[s.source], color: SOURCE_COLOR[s.source], values: mode === "spend" ? s.spend : s.conversions }));
    }
    const calc = (t: Totals) =>
      days.map((_, i) =>
        mode === "cpr" ? div(t.spend[i], t.conversions[i]) : mode === "roas" ? div(t.revenue[i], t.spend[i]) : div(t.clicks[i], t.impressions[i]) * 100,
      );
    return [
      { key: "cur", label: "This period", color: "var(--meta)", values: calc(cur) },
      { key: "prev", label: "Previous period", color: "var(--text-3)", values: calc(prev) },
    ];
  }, [stacked, bySource, mode, days, cur, prev]);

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

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - box.left - PAD.left) / step);
    setActive(i >= 0 && i < days.length ? i : null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") setActive((a) => Math.min(days.length - 1, (a ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? days.length) - 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };
  const tipX = active == null ? 0 : cx(active);
  const flip = tipX > width - 220;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="between">
        <div className="tabs" role="tablist" aria-label="Chart metric">
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={mode === t.key} onClick={() => setMode(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="legend">
          {series.map((s) => (
            <span key={s.key} className="chip">
              <i className={stacked ? "" : s.key === "prev" ? "dash" : "line"} style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>
      <div className="chart" ref={wrap}>
        <svg
          className="plot"
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          aria-label={`${tabs.find((t) => t.key === mode)?.label} per day. Use the arrow keys to read each day.`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          <g className="grid">
            {ticks.map((t) => (
              <line key={t} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            ))}
          </g>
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
            : series
                .slice()
                .reverse()
                .map((s) => (
                  <path
                    key={s.key}
                    d={linePath(s.values)}
                    fill="none"
                    style={{ stroke: s.color }}
                    strokeWidth={2}
                    strokeDasharray={s.key === "prev" ? "5 4" : undefined}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ))}
          {active != null && (
            <>
              <line className="hairline" x1={tipX} x2={tipX} y1={PAD.top} y2={PAD.top + innerH} />
              {!stacked &&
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
            {series.map((s) => (
              <div key={s.key} className="r">
                <span>
                  <i className={!stacked && s.key === "prev" ? "dash" : ""} style={{ background: s.color }} />
                  {s.label}
                </span>
                <b>{fmt(s.values[active])}</b>
              </div>
            ))}
            {stacked && (
              <div className="r total">
                <span>Total</span>
                <b>{fmt(totals[active])}</b>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
