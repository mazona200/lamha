import { getT } from "@/lib/i18n/server";

export default async function Loading() {
  const t = await getT();
  return (
    <main className="page" aria-busy="true" aria-label={t("Loading")}>
      <div className="skeleton" style={{ height: 28, width: 220 }} />
      <div className="kpis">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 96 }} />
        ))}
      </div>
      <div className="grid-main">
        <div className="skeleton" style={{ height: 320 }} />
        <div className="skeleton" style={{ height: 320 }} />
      </div>
      <div className="skeleton" style={{ height: 360 }} />
    </main>
  );
}
