import { WarRoom } from "@/components/WarRoom";
import { getOrg, requireAdmin } from "@/lib/auth";
import { refreshIfStale } from "@/lib/autoRefresh";
import { brandCss, resolveStyle, styleClasses } from "@/lib/branding";
import { BRAND } from "@/lib/config";
import { getLang, getT } from "@/lib/i18n/server";
import { warSnapshot } from "@/lib/warroom";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("War room") };
}

// One screen for the whole agency, built to stay open on a wall display: how
// today is going, which clients need eyes right now, and what changed.
export default async function War() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  // The war room wants numbers fresher than the dashboard's hour.
  await refreshIfStale(org.id, 15 * 60_000);
  const snap = await warSnapshot(org.id, t, lang);
  const style = resolveStyle(org.style);

  return (
    <div className={`tv war backdrop theme-dark ${styleClasses(style)}`}>
      {org.brandColor && <style dangerouslySetInnerHTML={{ __html: brandCss(org.brandColor) }} />}
      <WarRoom snap={snap} logo={org.logo} brand={BRAND.name} workspace={org.name} />
    </div>
  );
}
