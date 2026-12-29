"use client";

import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";

const B = ({ h, w }: { h: number | string; w?: number | string }) => <div className="skeleton" style={{ height: h, width: w }} />;

// The shape of the page that is coming, so waiting already shows the layout.
export function PageSkeleton() {
  const t = useT();
  const path = usePathname();
  const home = path === "/app";
  const flow = path === "/app/flow" || /^\/app\/clients\/[^/]+$/.test(path);
  const cards = /^\/app\/(clients|creatives|connections|team)$/.test(path);
  if (home)
    return (
      <main className="page home-page" aria-busy="true" aria-label={t("Loading")}>
        <div className="home">{["plan", "kpi-tile", "kpi-tile", "promo", "bars-tile", "share-tile", "links-tile", "table-tile"].map((c, i) => <div key={i} className={`skeleton ${c}`} />)}</div>
      </main>
    );
  return (
    <main className={`page${flow ? " flow-page" : ""}`} aria-busy="true" aria-label={t("Loading")}>
      <div className="sk-row"><B h={18} w={150} /><B h={flow ? 58 : 38} w={flow ? 340 : 260} /><B h={16} w={220} /></div>
      {flow ? (
        <><div className="skeleton" style={{ flex: 1, minHeight: 360, borderRadius: 22 }} /><B h={46} /></>
      ) : path === "/app/mixer" ? (
        <div className="mix-desk">{[0, 1, 2, 3, 4].map((i) => <B key={i} h="100%" />)}</div>
      ) : cards ? (
        <div className="platforms">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i}><B h={130} /><div className="sk-lines"><B h={14} w="45%" /><B h={11} w="28%" /></div></div>)}</div>
      ) : (
        <><div className="kpis-4">{[0, 1, 2, 3].map((i) => <B key={i} h={128} />)}</div><B h={300} /><B h={320} /></>
      )}
    </main>
  );
}
