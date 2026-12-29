"use client";

import { useEffect, useId, useRef } from "react";
import { useT } from "@/lib/i18n/client";

// A number whose digits roll into place, like a counter. Read out as plain text.
export function Roll({ text }: { text: string }) {
  let n = 0;
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      <span aria-hidden dir="ltr">
        {[...text].map((c, i) =>
          /\d/.test(c) ? (
            <i key={text.length - i} style={{ "--d": Number(c), "--n": n++ } as React.CSSProperties}>
              <em>{c}</em>
              <b>{"0123456789".split("").map((x) => <s key={x}>{x}</s>)}</b>
            </i>
          ) : (
            <u key={text.length - i} className={/[A-Za-z]/.test(c) ? "cur" : undefined}>{c === " " || c === "\u00a0" ? "\u00a0" : c}</u>
          ),
        )}
      </span>
    </span>
  );
}

// Smooth line over a fading fill; opens from the middle.
export function Wave({ values, color }: { values: number[]; color: string }) {
  const id = `w${useId().replace(/:/g, "")}`;
  const size = Math.max(1, Math.ceil(values.length / 13));
  const pts: number[] = [];
  // Whole groups counted back from the end; a short first group is left out.
  for (let i = values.length % size; i < values.length; i += size) pts.push(values.slice(i, i + size).reduce((a, b) => a + b, 0) / size);
  const hi = Math.max(...pts, 0);
  if (pts.length < 3 || hi <= 0) return <div className="wave" />;
  const lo = Math.min(...pts);
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * 200, hi === lo ? 40 : 74 - ((v - lo) / (hi - lo)) * 66] as const);
  let d = `M${xy[0][0]},${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length; i++) {
    const [ax, ay] = xy[i - 1];
    const [bx, by] = xy[i];
    const mid = ((ax + bx) / 2).toFixed(1);
    d += `C${mid},${ay.toFixed(1)} ${mid},${by.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  return (
    <svg className="wave" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={0.42} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${d}L200,100L0,100Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const TAU = Math.PI * 2;
const at = (r: number, a: number) => `${(110 + r * Math.sin(a)).toFixed(2)},${(110 - r * Math.cos(a)).toFixed(2)}`;

// Thick ring with rounded, separated pieces and the share written on each.
export function Donut({ parts, children }: { parts: { key: string; label: string; share: number; color: string }[]; children?: React.ReactNode }) {
  const id = `d${useId().replace(/:/g, "")}`;
  const R = 100;
  const r = 56;
  const round = 5; // half the round stroke that softens the corners
  let from = 0;
  return (
    <svg className="donut" viewBox="0 0 220 220" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round(p.share * 100)}%`).join(", ")}>
      <mask id={id}><circle className="donut-sweep" cx="110" cy="110" r="78" fill="none" stroke="#fff" strokeWidth="64" pathLength={1} transform="rotate(-90 110 110)" /></mask>
      <g mask={`url(#${id})`}>
        {parts.map((p) => {
          const a = from * TAU;
          const b = (from + p.share) * TAU;
          from += p.share;
          if (p.share > 0.995) return <circle key={p.key} cx="110" cy="110" r={(R + r) / 2} fill="none" stroke={p.color} strokeWidth={R - r} />;
          const pad = (rad: number) => Math.min((round + 1.5) / rad, (b - a) / 2 - 0.002);
          const [o, i] = [R - round, r + round];
          const big = b - a - 2 * pad(o) > Math.PI ? 1 : 0;
          return <path key={p.key} fill={p.color} stroke={p.color} strokeWidth={round * 2} strokeLinejoin="round" d={`M${at(o, a + pad(o))}A${o},${o} 0 ${big} 1 ${at(o, b - pad(o))}L${at(i, b - pad(i))}A${i},${i} 0 ${big} 0 ${at(i, a + pad(i))}Z`} />;
        })}
      </g>
      {(() => {
        let s = 0;
        return parts.map((p) => {
          const mid = (s + p.share / 2) * TAU;
          s += p.share;
          if (p.share < 0.07 || p.share > 0.995) return null;
          const [x, y] = at((R + r) / 2, mid).split(",").map(Number);
          return <g key={p.key} className="donut-tag"><circle cx={x} cy={y} r="16" /><text x={x} y={y + 4} textAnchor="middle">{Math.round(p.share * 100)}%</text></g>;
        });
      })()}
      {children}
    </svg>
  );
}

// The "it worked" pop-up: a green tick with dots flying off, page blurred behind.
export function Success({ title, body, onClose }: { title: string; body: string; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="won" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={title}>
      <div className="won-in">
        <Tick />
        <h2>{title}</h2>
        <p>{body}</p>
        <button type="button" className="btn secondary block" onClick={() => ref.current?.close()}>{t("Close")}</button>
      </div>
    </dialog>
  );
}

const DOTS = [[-2, -58, 9, 0], [52, -44, 7, 1], [-58, -34, 4, 1], [-68, 2, 5, 0], [66, -10, 6, 2], [44, 30, 6, 1], [-46, 26, 4, 2], [-34, 52, 8, 0], [40, 56, 3, 2], [74, 16, 3, 0], [-22, -48, 3, 0]];
export const Tick = () => (
  <svg className="tick" viewBox="-90 -76 180 152" aria-hidden>
    {DOTS.map(([x, y, r, c], i) => <circle key={i} className={`dot c${c}`} cx={x} cy={y} r={r} style={{ "--x": `${-x * 0.7}px`, "--y": `${-y * 0.7}px`, "--n": i } as React.CSSProperties} />)}
    <circle className="disc" r="38" />
    <path d="m-13 1 9 9 17-20" fill="none" stroke="#0e1c12" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
  </svg>
);
