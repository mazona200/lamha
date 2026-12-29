import { todayISO } from "@/lib/config";
import { controlState, liveStatuses } from "@/lib/controls";
import { creativeAds, patternsByClient } from "@/lib/creatives";
import type { T } from "@/lib/i18n";
import type { Filter, Range } from "@/lib/queries";
import {
  CreativeControls,
  CreativeGrid,
  CreativeSummary,
  FatigueRule,
  NoCreatives,
  PatternCard,
  SHOWS,
  SORTS,
  sortAds,
  type ShowKey,
  type SortKey,
} from "./CreativeGallery";

const PATTERN_CARDS = 6;

// The body shared by the agency-wide and per-client creative pages: summary,
// what wins per client, then the gallery. The page does auth and the header.
export async function CreativesView({
  range,
  filter,
  currency,
  timeZone,
  sp,
  basePath,
  agency,
  t,
}: {
  range: Range;
  filter: Filter;
  currency: string;
  timeZone: string;
  sp: Record<string, string>;
  basePath: string;
  agency: boolean;
  t: T;
}) {
  // A workspace that hasn't had the creative tables added yet shows a note, not an error page.
  const ads = await creativeAds(range, filter, todayISO(timeZone)).catch(() => null);
  if (!ads) return <NoCreatives unavailable t={t} />;
  if (!ads.length) return <NoCreatives t={t} />;

  const sort = SORTS.find((s) => s.key === sp.sort)?.key ?? "spend";
  const show = SHOWS.find((s) => s.key === sp.show)?.key ?? "all";
  const hrefFor = (patch: { sort?: SortKey; show?: ShowKey }) => {
    const q = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string"));
    for (const [k, v] of Object.entries(patch)) q.set(k, v);
    return `${basePath}?${q}`;
  };
  const patterns = patternsByClient(ads);
  const shown = sortAds([...ads], sort, show);
  // Where pausing from Pace is set up, show each ad's live status and a pause / resume button.
  const canControl = (await controlState(filter.orgId).catch(() => "off" as const)) === "ready";
  if (canControl) {
    const live = await liveStatuses(filter.orgId, "ad", shown.map((a) => ({ id: a.adId, accountId: a.accountId })));
    for (const a of shown) a.status = live.get(a.adId) ?? a.status;
  }

  return (
    <>
      <CreativeSummary ads={ads} currency={currency} t={t} />
      <FatigueRule t={t} />
      <section className="cr-section" aria-label={t("What wins")}>
        <div className="cr-title">
          <h2>{t(agency ? "What wins, by client" : "What wins")}</h2>
          <p className="muted small">{t("Which format and which name tag earn the most, so the next round of creatives can lean on them.")}</p>
        </div>
        <div className={agency ? "grid-2" : undefined}>
          {patterns.slice(0, agency ? PATTERN_CARDS : 1).map((p) => (
            <PatternCard key={p.clientId ?? "none"} p={p} currency={currency} t={t} agency={agency} />
          ))}
        </div>
        {agency && patterns.length > PATTERN_CARDS && <p className="muted small">{t("Showing the {n} clients with the most creative spend. Filter by client to see the others.", { n: PATTERN_CARDS })}</p>}
      </section>
      <section className="cr-section" aria-label={t("Gallery")}>
        <div className="cr-title">
          <h2>{t("Gallery")}</h2>
          <CreativeControls sort={sort} show={show} hrefFor={hrefFor} t={t} />
        </div>
        <CreativeGrid ads={shown} currency={currency} t={t} agency={agency} control={canControl} />
      </section>
    </>
  );
}
