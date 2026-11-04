import Link from "next/link";
import { syncNow } from "@/app/app/actions";
import type { DataHealth } from "@/lib/health";
import { connectors } from "@/lib/platforms";
import type { T } from "@/lib/i18n";
import { SubmitButton } from "./SubmitButton";

// Tells people when numbers may be missing, instead of letting a failed sync
// pass for a quiet day. Agency staff see what failed and can sync again;
// client logins only get a plain note (no account names or error text).
export function DataHealthBanner({ health, isClient, canSync, timeZone, locale, t }: { health: DataHealth; isClient: boolean; canSync: boolean; timeZone: string; locale: string; t: T }) {
  if (health.level === "ok") return null;
  const when = health.asOf ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone }).format(health.asOf) : null;
  if (isClient) {
    return (
      <div className="notice warn" role="status">
        {t("The latest numbers are still being updated, so recent days may show less than the platform does.")}
        {when ? ` ${t("Complete up to {time}.", { time: when })}` : ""}
      </div>
    );
  }
  const names = health.broken.map((p) => t(connectors[p]?.label ?? p));
  return (
    <div className="notice warn health-banner" role="status">
      <div className="health-text">
        <b>{t("Some numbers may be incomplete")}</b>
        <span>
          {[
            health.failing.length ? t(health.failing.length === 1 ? "{n} ad account failed to sync" : "{n} ad accounts failed to sync", { n: health.failing.length }) : "",
            names.length ? t("{platforms} needs reconnecting", { platforms: names.join(", ") }) : "",
            !health.failing.length && !names.length ? t(health.stale === 1 ? "{n} account hasn’t synced in over a day" : "{n} accounts haven’t synced in over a day", { n: health.stale }) : "",
          ].filter(Boolean).join(" · ")}
          {". "}
          {t("Recent days can show less spend than the platform does until they sync again.")}
          {when ? ` ${t("Complete up to {time}.", { time: when })}` : ""}
        </span>
      </div>
      <div className="health-actions">
        <Link href={names.length ? "/app/connections" : "/app/sync"}>{t(names.length ? "Fix it →" : "See what failed →")}</Link>
        {canSync && (
          <form action={syncNow}>
            <SubmitButton className="btn secondary sm" pendingText={t("Syncing…")}>{t("Sync now")}</SubmitButton>
          </form>
        )}
      </div>
    </div>
  );
}
