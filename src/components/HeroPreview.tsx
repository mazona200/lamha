// A static, illustrative dashboard for the landing page (example numbers only).
import { getT } from "@/lib/i18n/server";

const BARS = [
  [42, 18, 12, 6], [46, 20, 11, 7], [40, 17, 14, 6], [52, 22, 13, 8], [55, 21, 15, 9], [49, 19, 12, 7], [58, 24, 16, 9],
  [61, 23, 15, 10], [57, 25, 17, 9], [63, 26, 16, 11], [66, 24, 18, 10], [60, 27, 17, 12], [70, 28, 19, 11], [74, 30, 18, 12],
];
const COLORS = ["var(--meta)", "var(--google)", "var(--tiktok)", "var(--snapchat)"];
const NAMES = ["Meta", "Google", "TikTok", "Snapchat"];

export async function HeroPreview() {
  const t = await getT();
  const max = 140;
  const w = 560;
  const h = 170;
  const step = w / BARS.length;
  const bw = step * 0.62;
  return (
    <figure className="shot hero-preview" aria-label={t("Example dashboard with sample numbers")}>
      <div className="hp-top">
        <span className="hp-dot" /> <span className="hp-dot" /> <span className="hp-dot" />
        <span className="subtle small" style={{ marginInlineStart: 8 }}>{t("Overview · Last 14 days · example data")}</span>
      </div>
      <div className="hp-body">
        <div className="hp-kpis">
          {[
            [t("Ad spend"), "EGP 1.42M", "↑ 12%", ""],
            [t("Results"), "18,940", "↑ 9%", "good"],
            [t("Cost / result"), "EGP 74.90", "↓ 6%", "good"],
            ["ROAS", "3.4×", "↑ 4%", "good"],
          ].map(([l, v, d, tone]) => (
            <div key={l} className="kpi">
              <div className="top">
                <span className="label">{l}</span>
                <span className={`delta ${tone}`}>{d}</span>
              </div>
              <div className="value num">{v}</div>
            </div>
          ))}
        </div>
        <div className="hp-chart card card-pad">
          <div className="legend" style={{ marginBottom: 8 }}>
            {NAMES.map((n, i) => (
              <span key={n} className="chip">
                <i style={{ background: COLORS[i], width: 10, height: 10 }} />
                {n}
              </span>
            ))}
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="presentation">
            {[0.25, 0.5, 0.75, 1].map((t) => (
              <line key={t} x1={0} x2={w} y1={h - t * h} y2={h - t * h} stroke="var(--border)" />
            ))}
            {BARS.map((b, i) => {
              let acc = 0;
              return b.map((v, j) => {
                const y0 = h - (acc / max) * h;
                acc += v;
                const y1 = h - (acc / max) * h;
                return <rect key={`${i}-${j}`} x={i * step + (step - bw) / 2} y={y1} width={bw} height={Math.max(0, y0 - y1 - (j ? 2 : 0))} rx={j === b.length - 1 ? 3 : 0} style={{ fill: COLORS[j] }} />;
              });
            })}
          </svg>
        </div>
        <div className="hp-insights">
          <div className="insight good"><span className="insight-label">{t("Improving")}</span><h3>{t("Herbal Co: cost per result down 18%")}</h3></div>
          <div className="insight bad"><span className="insight-label">{t("Watch")}</span><h3>{t("“Story Ads” cost per result up 31%")}</h3></div>
        </div>
      </div>
    </figure>
  );
}
