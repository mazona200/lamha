import Link from "next/link";
import { RANGE_PRESETS, type Range } from "@/lib/queries";

export function RangeFilter({ range, basePath, extra = {} }: { range: Range; basePath: string; extra?: Record<string, string> }) {
  const href = (key: string) => `${basePath}?${new URLSearchParams({ ...extra, range: key })}`;
  return (
    <div className="filters">
      <div className="seg" role="group" aria-label="Date range">
        {RANGE_PRESETS.map((p) => (
          <Link key={p.key} href={href(p.key)} aria-current={range.key === p.key ? "true" : undefined}>
            {p.label}
          </Link>
        ))}
      </div>
      <form action={basePath} method="get">
        {Object.entries(extra).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <input type="hidden" name="range" value="custom" />
        <input type="date" name="from" defaultValue={range.from} aria-label="From" />
        <span className="muted">→</span>
        <input type="date" name="to" defaultValue={range.to} aria-label="To" />
        <button className="btn ghost" type="submit">Apply</button>
      </form>
    </div>
  );
}
