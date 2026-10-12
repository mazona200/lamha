"use client";

import { useEffect, useRef, useState } from "react";

export type Series = { key: string; label: string; color: string; values: number[] };

const H = 240;
const PAD = { top: 8, right: 8, bottom: 26, left: 56 };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function label(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

// Rect with only the top corners rounded (data end), anchored flat on the baseline.
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function SpendChart({ days, series, unit }: { days: string[]; series: Series[]; unit: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totals = days.map((_, i) => series.reduce((s, x) => s + (x.values[i] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const step = innerW / Math.max(days.length, 1);
  const barW = Math.max(2, Math.min(28, step * 0.7));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(innerW / 70)));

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

  const tipLeft = active == null ? 0 : PAD.left + active * step + step / 2;

  return (
    <div className="chart" ref={wrap}>
      <div className="legend">
        {series.map((s) => (
          <span key={s.key} className="chip">
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <svg
        width={width}
        height={H}
        viewBox={`0 0 ${width} ${H}`}
        role="img"
        aria-label={`Daily ad spend by platform in ${unit}. Use left and right arrow keys to read each day.`}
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
            <text key={t} x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {compact.format(t)}
            </text>
          ))}
          {days.map((d, i) =>
            i % labelEvery === 0 ? (
              <text key={d} x={PAD.left + i * step + step / 2} y={H - 6} textAnchor="middle">
                {label(d)}
              </text>
            ) : null,
          )}
        </g>
        {days.map((d, i) => {
          let acc = 0;
          const x = PAD.left + i * step + (step - barW) / 2;
          const segs = series
            .map((s) => ({ s, v: s.values[i] ?? 0 }))
            .filter((p) => p.v > 0);
          return (
            <g key={d} className={`col${active === i ? " active" : ""}`}>
              {segs.map(({ s, v }, j) => {
                const y0 = y(acc);
                acc += v;
                const y1 = y(acc);
                // 2px surface gap between stacked segments.
                const h = Math.max(0, y0 - y1 - (j > 0 ? 2 : 0));
                const top = j === segs.length - 1;
                return top ? (
                  <path key={s.key} className="seg" d={topRounded(x, y1, barW, h, 4)} style={{ fill: s.color }} />
                ) : (
                  <rect key={s.key} className="seg" x={x} y={y1} width={barW} height={h} style={{ fill: s.color }} />
                );
              })}
            </g>
          );
        })}
        {active != null && (
          <line className="hairline" x1={tipLeft} x2={tipLeft} y1={PAD.top} y2={PAD.top + innerH} />
        )}
      </svg>
      {active != null && (
        <div
          className="tooltip"
          style={{
            top: 24,
            left: tipLeft > width - 200 ? undefined : tipLeft + 12,
            right: tipLeft > width - 200 ? width - tipLeft + 12 : undefined,
          }}
        >
          <div className="t">{label(days[active])}</div>
          {series.map((s) => (
            <div key={s.key} className="r">
              <span>
                <i style={{ background: s.color }} />
                {s.label}
              </span>
              <b>{full.format(s.values[active] ?? 0)}</b>
            </div>
          ))}
          <div className="r total">
            <span>Total {unit}</span>
            <b>{full.format(totals[active])}</b>
          </div>
        </div>
      )}
    </div>
  );
}
