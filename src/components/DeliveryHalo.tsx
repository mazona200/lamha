// Delivery-app orders (bars) against ad spend on other platforms (line), one
// point per day. Server-rendered SVG that scales to its box; each day has a
// native tooltip.
const W = 720;
const H = 240;
const PAD = { top: 12, right: 52, bottom: 28, left: 46 };
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function niceMax(v: number) {
  if (!(v > 0)) return 1;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
}

export function DeliveryHalo({
  days,
  orders,
  spend,
  labels,
  ordersLabel,
  spendLabel,
  summary,
}: {
  days: string[];
  orders: number[];
  spend: number[];
  labels: string[]; // formatted date for each day
  ordersLabel: string;
  spendLabel: string;
  summary: string;
}) {
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const oMax = niceMax(Math.max(...orders, 0));
  const sMax = niceMax(Math.max(...spend, 0));
  const step = iw / days.length;
  const barW = Math.max(2, Math.min(18, step * 0.62));
  const x = (i: number) => PAD.left + step * i + step / 2;
  const yo = (v: number) => PAD.top + ih - (v / oMax) * ih;
  const ys = (v: number) => PAD.top + ih - (v / sMax) * ih;
  const line = spend.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${ys(v).toFixed(1)}`).join("");
  const ticks = [0, 0.5, 1];
  const labelAt = [0, Math.floor((days.length - 1) / 2), days.length - 1].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} style={{ width: "100%", height: "auto", display: "block" }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + ih - t * ih} y2={PAD.top + ih - t * ih} stroke="var(--border)" strokeWidth={1} />
          <text x={PAD.left - 6} y={PAD.top + ih - t * ih + 4} textAnchor="end" fontSize={10.5} fill="var(--text-3)">{compact.format(oMax * t)}</text>
          <text x={W - PAD.right + 6} y={PAD.top + ih - t * ih + 4} fontSize={10.5} fill="var(--text-3)">{compact.format(sMax * t)}</text>
        </g>
      ))}
      {orders.map((v, i) => (
        <rect key={days[i]} x={x(i) - barW / 2} y={yo(v)} width={barW} height={Math.max(0, PAD.top + ih - yo(v))} rx={2} fill="var(--talabat)" opacity={0.85}>
          <title>{`${labels[i]}: ${Math.round(v)} ${ordersLabel} · ${compact.format(spend[i])} ${spendLabel}`}</title>
        </rect>
      ))}
      <path d={line} fill="none" stroke="var(--meta)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {labelAt.map((i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"} fontSize={10.5} fill="var(--text-3)">{labels[i]}</text>
      ))}
    </svg>
  );
}
