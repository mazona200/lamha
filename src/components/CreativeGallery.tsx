import Link from "next/link";
import type { ClientPatterns, CreativeAd } from "@/lib/creatives";
import { FATIGUE_RULE, UNTAGGED, WIN, type Group, type Pattern } from "@/lib/creativeLogic";
import { count, money, pct, ratio } from "@/lib/format";
import type { T } from "@/lib/i18n";
import { ControlButton } from "./ControlButton";

export type SortKey = "spend" | "ctr" | "cpr" | "roas";
export type ShowKey = "all" | "worn" | "winners";
export const SORTS: { key: SortKey; label: string }[] = [
  { key: "spend", label: "Spend" },
  { key: "ctr", label: "CTR" },
  { key: "cpr", label: "Cost per result" },
  { key: "roas", label: "ROAS" },
];
export const SHOWS: { key: ShowKey; label: string }[] = [
  { key: "all", label: "All ads" },
  { key: "worn", label: "Wearing out" },
  { key: "winners", label: "Winners" },
];

const FORMAT_LABEL: Record<string, string> = { image: "Image", video: "Video", carousel: "Carousel", unknown: "Unknown" };

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.round(Math.abs(v) * 100)}%`;
const wearing = (a: CreativeAd) => a.fatigue?.status === "fatigued";

export function sortAds(list: CreativeAd[], sort: SortKey, show: ShowKey) {
  const rows = list.filter((a) => (show === "worn" ? a.fatigue && a.fatigue.status !== "ok" && a.fatigue.status !== "early" : show === "winners" ? a.winner : true));
  // Missing numbers (no results, no revenue) always sink to the bottom.
  const key = (a: CreativeAd) => (sort === "spend" ? a.spend : sort === "ctr" ? a.ctr : sort === "cpr" ? -a.cpr : a.roas);
  const val = (a: CreativeAd) => (Number.isFinite(key(a)) ? key(a) : -Infinity);
  return rows.sort((a, b) => (show === "worn" ? Number(wearing(b)) - Number(wearing(a)) : 0) || val(b) - val(a));
}

// A line of daily CTR; days without delivery are gaps, not zeros.
function CtrLine({ values }: { values: number[] }) {
  const pts = values.map((v, i) => [i, v] as const).filter(([, v]) => Number.isFinite(v));
  if (pts.length < 4) return <span className="cr-line none" aria-hidden />;
  const w = 100;
  const h = 26;
  const max = Math.max(...pts.map(([, v]) => v));
  const min = Math.min(...pts.map(([, v]) => v));
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * w;
  const y = (v: number) => (max === min ? h / 2 : h - 2 - ((v - min) / (max - min)) * (h - 4));
  const d = pts.map(([i, v], n) => `${n ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return (
    <svg className="cr-line" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Thumb({ ad, t }: { ad: CreativeAd; t: T }) {
  return (
    <div className="cr-thumb">
      {ad.thumbnailUrl ? (
        // Meta's signed image links: no referrer, and the card still reads fine if one has expired.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ad.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        <span className="cr-none" aria-hidden>
          {ad.format === "video" ? "▶" : ad.format === "carousel" ? "▭▭" : "▣"}
        </span>
      )}
      <span className="cr-fmt badge plain">{t(FORMAT_LABEL[ad.format])}</span>
      {wearing(ad) ? (
        <span className="cr-flag badge bad">{t("Wearing out")}</span>
      ) : ad.fatigue?.status === "watch" ? (
        <span className="cr-flag badge warn">{t("Watch")}</span>
      ) : ad.winner ? (
        <span className="cr-flag badge ok">{t("Winner")}</span>
      ) : null}
    </div>
  );
}

// Meta's effective status for an ad: what to show, and which button (if any) fits.
function adState(status: string | null): { paused: boolean; above: boolean; can: "pause" | "resume" | null } {
  if (status === "PAUSED") return { paused: true, above: false, can: "resume" };
  if (status === "CAMPAIGN_PAUSED" || status === "ADSET_PAUSED") return { paused: true, above: true, can: null };
  if (status === "ARCHIVED" || status === "DELETED") return { paused: false, above: false, can: null };
  return { paused: false, above: false, can: "pause" };
}

function AdCard({ ad, currency, t, agency, control }: { ad: CreativeAd; currency: string; t: T; agency: boolean; control: boolean }) {
  const f = ad.fatigue;
  const st = adState(ad.status);
  const down = f && (f.status === "fatigued" || f.status === "watch") && f.ctrChange != null;
  return (
    <article className={`card cr-card ${f?.status === "fatigued" ? "worn" : ""} ${st.paused ? "paused" : ""}`}>
      <Thumb ad={ad} t={t} />
      <div className="cr-body">
        <h3 className="cr-name" title={ad.name}>{ad.name}</h3>
        <div className="cr-sub small muted">
          {agency && ad.clientSlug ? <Link href={`/app/clients/${ad.clientSlug}/creatives`}>{ad.clientName}</Link> : agency ? ad.clientName : null}
          {agency && ad.campaignName ? " · " : null}
          {ad.campaignName}
        </div>
        <dl className="cr-metrics">
          <div><dt>{t("Spend")}</dt><dd>{money(ad.spend, currency, { compact: true })}</dd></div>
          <div><dt>{t("CTR")}</dt><dd>{pct(ad.ctr)}</dd></div>
          <div><dt>{t("Cost / result")}</dt><dd>{money(ad.cpr, currency)}</dd></div>
          <div><dt>{t("ROAS")}</dt><dd>{ratio(ad.roas)}</dd></div>
        </dl>
        <div className="cr-trend">
          <CtrLine values={ad.trend} />
          <span className="small muted">{t("daily CTR")}</span>
        </div>
        {down && f ? (
          <p className={`cr-why small ${f.status === "fatigued" ? "bad" : "warn"}`}>
            {t("CTR {pct} vs its first week", { pct: signed(f.ctrChange!) })}
            {f.cprChange != null && f.cprChange >= FATIGUE_RULE.cprRise ? ` · ${t("cost per result {pct}", { pct: signed(f.cprChange) })}` : ""}
            {f.approxStart ? <span className="muted" title={t("Already running when our history starts, so its first week is the first one we have.")}> *</span> : null}
          </p>
        ) : null}
        {st.paused && <p className="cr-paused small">⏸ {t(st.above ? "Paused above this ad" : "Paused")}</p>}
        {ad.tags.length > 0 && (
          <div className="cr-tags">
            {ad.tags.map((g) => (
              <span key={g} className="cr-tag">{t(g)}</span>
            ))}
          </div>
        )}
        {control && st.can && (
          <div className="cr-actions">
            <ControlButton accountId={ad.accountId} kind="ad" targetId={ad.adId} name={ad.name} context={[ad.clientName, ad.campaignName].filter(Boolean).join(" · ")} to={st.can === "pause" ? "paused" : "active"} />
          </div>
        )}
      </div>
    </article>
  );
}

function GroupTable({ title, groups, metric, winner, currency, t }: { title: string; groups: Group[]; metric: "roas" | "cpr"; winner: Pattern | null; currency: string; t: T }) {
  const rows = groups.filter((g) => g.key !== "unknown");
  if (!rows.length) return null;
  return (
    <div className="cr-scroll">
    <table className="cr-table">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col" />
          <th scope="col" className="cr-ads">{t("Ads")}</th>
          <th scope="col">{t("Spend")}</th>
          <th scope="col">{t("CTR")}</th>
          <th scope="col">{metric === "roas" ? t("ROAS") : t("Cost / result")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((g) => {
          const label = g.key === UNTAGGED ? t(UNTAGGED) : t(FORMAT_LABEL[g.key] ?? g.key);
          const wins = winner?.group.key === g.key;
          return (
            <tr key={g.key} className={wins ? "wins" : undefined}>
              <th scope="row">
                {label}
                {wins && <span className="badge ok plain">{t("Wins")}</span>}
              </th>
              <td className="cr-ads">{count(g.ads)}</td>
              <td>{money(g.spend, currency, { compact: true })}</td>
              <td>{pct(g.ctr)}</td>
              <td>{metric === "roas" ? ratio(g.roas) : money(g.cpr, currency)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
    </div>
  );
}

function verdict(p: Pattern | null, noun: string, t: T) {
  if (!p) return null;
  const name = p.dimension === "format" ? t(FORMAT_LABEL[p.group.key] ?? p.group.key) : t(p.group.key);
  const edge = Math.round(p.edge * 100);
  return (
    <li>
      <b>{t(noun, { name })}</b>{" "}
      <span className="muted">{p.metric === "cpr" ? t("{pct}% cheaper per result than the rest of the ads", { pct: edge }) : t("{pct}% more revenue per spend than the rest of the ads", { pct: edge })}</span>
    </li>
  );
}

export function PatternCard({ p, currency, t, agency }: { p: ClientPatterns; currency: string; t: T; agency: boolean }) {
  const none = !p.bestFormat && !p.bestTag;
  return (
    <section className="card cr-pattern" aria-label={p.clientName}>
      <div className="card-head">
        <div>
          <h3>{agency && p.clientSlug ? <Link href={`/app/clients/${p.clientSlug}/creatives`}>{p.clientName}</Link> : p.clientName}</h3>
          <div className="sub">
            {t(p.total.ads === 1 ? "{n} ad · {spend} spend" : "{n} ads · {spend} spend", { n: p.total.ads, spend: money(p.total.spend, currency, { compact: true }) })}
            {" · "}
            {p.metric === "roas" ? t("judged by ROAS") : t("judged by cost per result")}
          </div>
        </div>
      </div>
      <div className="card-body cr-pattern-body">
        <ul className="cr-verdicts">
          {verdict(p.bestFormat, "{name} wins on format", t)}
          {verdict(p.bestTag, "“{name}” wins on name tag", t)}
          {none && <li className="muted">{t("No clear winner yet. A group needs {share}% of the spend and {n}+ results to count.", { share: Math.round(WIN.minShare * 100), n: WIN.minResults })}</li>}
        </ul>
        <div className="cr-tables">
          <GroupTable title={t("By format")} groups={p.formats} metric={p.metric} winner={p.bestFormat} currency={currency} t={t} />
          <GroupTable title={t("By name tag")} groups={p.tags} metric={p.metric} winner={p.bestTag} currency={currency} t={t} />
        </div>
      </div>
    </section>
  );
}

export function FatigueRule({ t }: { t: T }) {
  const R = FATIGUE_RULE;
  return (
    <details className="card cr-rule">
      <summary>{t("How fatigue is flagged")}</summary>
      <p className="small muted">
        {t("An ad is flagged when its link click-through rate over the last {days} complete days is at least {drop}% below its first {days} days of delivery, with {imp}+ impressions in each week, while it still gets at least {hold}% of its first week’s spend.", {
          days: R.window,
          drop: Math.round(R.ctrDrop * 100),
          imp: count(R.minImpressions),
          hold: Math.round(R.spendHolds * 100),
        })}{" "}
        {t("It shows as “Wearing out” when the drop is {strong}% or more, or when cost per result also rose {cpr}% or more (with {res}+ results in both weeks). Smaller drops show as “Watch”. Ads under {age} days old are not judged.", {
          strong: Math.round(R.strongCtrDrop * 100),
          cpr: Math.round(R.cprRise * 100),
          res: R.minResults,
          age: R.window * 2,
        })}{" "}
        {t("A winner has {share}% of the client’s spend and is {edge}% better than the client’s average ad.", { share: Math.round(WIN.adMinShare * 100), edge: Math.round(WIN.adEdge * 100) })}
      </p>
    </details>
  );
}

export function CreativeSummary({ ads, currency, t }: { ads: CreativeAd[]; currency: string; t: T }) {
  const spend = ads.reduce((a, x) => a + x.spend, 0);
  const worn = ads.filter(wearing).length;
  const winners = ads.filter((a) => a.winner).length;
  const tiles: { label: string; value: string; tone?: "bad" | "good" }[] = [
    { label: t("Ads with delivery"), value: count(ads.length) },
    { label: t("Spend on these ads"), value: money(spend, currency, { compact: true }) },
    { label: t("Wearing out"), value: count(worn), tone: worn ? "bad" : undefined },
    { label: t("Winners"), value: count(winners), tone: winners ? "good" : undefined },
  ];
  return (
    <div className="kpis kpis-4">
      {tiles.map((x) => (
        <div key={x.label} className="kpi">
          <div className="top"><span className="label">{x.label}</span></div>
          <div className="value" style={x.tone ? { color: `var(--${x.tone})` } : undefined}>{x.value}</div>
        </div>
      ))}
    </div>
  );
}

export function CreativeControls({ sort, show, hrefFor, t }: { sort: SortKey; show: ShowKey; hrefFor: (patch: { sort?: SortKey; show?: ShowKey }) => string; t: T }) {
  return (
    <div className="cr-controls">
      <div className="chipset" role="group" aria-label={t("Show")}>
        {SHOWS.map((s) => (
          <Link key={s.key} href={hrefFor({ show: s.key })} className="chip-toggle" aria-pressed={show === s.key} scroll={false}>{t(s.label)}</Link>
        ))}
      </div>
      <div className="chipset" role="group" aria-label={t("Sort by")}>
        <span className="small muted">{t("Sort by")}</span>
        {SORTS.map((s) => (
          <Link key={s.key} href={hrefFor({ sort: s.key })} className="chip-toggle" aria-pressed={sort === s.key} scroll={false}>{t(s.label)}</Link>
        ))}
      </div>
    </div>
  );
}

export function CreativeGrid({ ads, currency, t, agency, control = false }: { ads: CreativeAd[]; currency: string; t: T; agency: boolean; control?: boolean }) {
  if (!ads.length) return <div className="card card-pad muted">{t("No ads match this view.")}</div>;
  return (
    <div className="cr-grid">
      {ads.map((a) => (
        <AdCard key={a.key} ad={a} currency={currency} t={t} agency={agency} control={control} />
      ))}
    </div>
  );
}

export function NoCreatives({ unavailable, t }: { unavailable?: boolean; t: T }) {
  return (
    <div className="card card-pad cr-empty">
      <h3>{unavailable ? t("Creatives aren’t available on this workspace yet") : t("No creative data in this range")}</h3>
      <p className="muted small">
        {unavailable
          ? t("The creative tables haven’t been set up in the database yet.")
          : t("Ad-level numbers come from Meta on each sync. If Meta was connected a moment ago, or this range is before the first sync, try again after the next sync or widen the range.")}
      </p>
    </div>
  );
}
