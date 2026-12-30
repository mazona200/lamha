import Link from "next/link";
import { disconnect, setConnectionClient, syncNow } from "@/app/app/actions";
import { MARKETPLACES, PLATFORMS, type Platform } from "@/lib/db";
import type { StoreCard } from "./StoreConnections";
import { dateTime } from "@/lib/format";
import type { Lang, T } from "@/lib/i18n";
import { MARKET_LABEL } from "@/lib/marketplace";
import { SITE } from "@/lib/config";
import { cleanPackage, sourceOfPlatform } from "@/lib/plans";
import { connectors } from "@/lib/platforms";
import { ACTIONS_ENABLED } from "@/lib/platforms/meta";
import { appConfigured } from "@/lib/platforms/types";
import { SourceIcon } from "@/lib/sources";
import { PlatformLogo } from "./PlatformLogo";
import { StoreConnections } from "./StoreConnections";
import { SubmitButton } from "./SubmitButton";
import { Tabs } from "./Tabs";
import { Select } from "./Select";

const MARKET_ABOUT = {
  talabat: "Sponsored listings and promotions from the Talabat advertiser portal.",
  hungerstation: "Campaign reports from the HungerStation vendor and ads portal.",
  noonminutes: "Noon Minutes ads and sales reports from noon’s partner portal.",
} as const;

const ABOUT: Record<Platform, { letter: string; body: string }> = {
  meta: { letter: "M", body: "Facebook & Instagram ad accounts you can access in Business Manager." },
  google: { letter: "G", body: "Every account under your Google Ads manager (MCC) account." },
  tiktok: { letter: "T", body: "Advertiser accounts in your TikTok Business Center." },
  snapchat: { letter: "S", body: "Ad accounts in your Snapchat Business organisation." },
  amazon: { letter: "a", body: "Sponsored Products, Brands and Display for every Amazon store you manage (Egypt, UAE, Saudi and more)." },
};

type Row = { id: number; platform: Platform; status: string; lastError: string | null; clientId: number | null };
type AdRow = { name: string; connectionId: number | null; last: Date | null };

// The Connections page body: one tab each for ad platforms, online stores,
// delivery apps and manual data. The page itself only loads the data.
export function ConnectionsView({
  rows,
  storeRows,
  clientRows,
  accounts,
  adRows,
  reason,
  sp,
  timeZone,
  packageRaw,
  t,
  lang,
}: {
  rows: Row[];
  storeRows: StoreCard[];
  clientRows: { id: number; name: string }[];
  accounts: { platform: string; n: number; last: Date | null }[];
  adRows: AdRow[];
  reason?: string;
  sp: Record<string, string>;
  timeZone: string;
  packageRaw: unknown;
  t: T;
  lang: Lang;
}) {
  const clientName = new Map(clientRows.map((c) => [c.id, c.name]));

  // Platforms outside the workspace's package still work during the beta; just say so.
  const pkg = cleanPackage(packageRaw as Parameters<typeof cleanPackage>[0]);
  const outside = (platform: string) => {
    const src = sourceOfPlatform(platform);
    return !SITE.isPrivate && pkg != null && src != null && !pkg.platforms.includes(src) ? <span className="badge plain" title={t("Change it in Settings → Package")}>{t("Not in your package · free in beta")}</span> : null;
  };

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Data")}</span>
          <h1>{t("Connections")}</h1>
          <p className="muted small">{t("Add a login for your agency, and one for any client who has their own. Every ad account is found automatically and refreshed every day.")}</p>
        </div>
        <div className="row">
          <Link href="/app/sync" className="btn ghost">{t("Sync log")}</Link>
          {rows.length > 0 && (
            <form action={syncNow}>
              <SubmitButton pendingText={t("Syncing… this can take a few minutes")}>{t("Sync now")}</SubmitButton>
            </form>
          )}
        </div>
      </div>

      {sp.connected && (
        <div className="notice ok" role="status">
          {(() => {
            const label = t(connectors[sp.connected as Platform]?.label ?? "Platform");
            if (sp.n === "1") return t("{platform} connected — found 1 ad account. Click “Sync now” to pull the numbers straight away.", { platform: label });
            if (sp.n) return t("{platform} connected — found {n} ad accounts. Click “Sync now” to pull the numbers straight away.", { platform: label, n: sp.n });
            return t("{platform} connected — found your ad accounts. Click “Sync now” to pull the numbers straight away.", { platform: label });
          })()}
          {sp.separate && <> {t("You signed in as someone else, so it was added as a separate login. The one you had is unchanged.")}</>}
        </div>
      )}
      {sp.err && <div className="notice err" role="status">{t("That connection didn’t go through. Logins you already had were kept as they were.")}{reason && <> {reason}</>}</div>}

      <Tabs
        tabs={[
          {
            id: "ads",
            label: t("Ad platforms"),
            content: (
              <div className="platforms">
                {PLATFORMS.map((p) => {
                  const c = connectors[p];
                  const logins = rows.filter((r) => r.platform === p);
                  const available = appConfigured(c);
                  const short = c.label.split(" ")[0];
                  return (
                    <section key={p} className="card platform" id={p}>
                      <div className="meta-line">
                        <PlatformLogo id={p} />
                        <div style={{ flex: 1 }}>
                          <h2>{t(c.label)}</h2>
                          <div className="small muted">{t(ABOUT[p].body)}</div>
                        </div>
                      </div>
                      {logins.length === 0 && <div className="small"><span className="row" style={{ gap: 6 }}><span className="badge plain">{t("Not connected")}</span>{outside(p)}</span></div>}
                      {logins.map((l) => {
                        const mine = adRows.filter((a) => a.connectionId === l.id);
                        const last = mine.reduce<Date | null>((m, a) => (a.last && (!m || a.last > m) ? a.last : m), null);
                        const names = mine.slice(0, 2).map((a) => a.name).join(", ");
                        return (
                          <div key={l.id} className="login">
                            <div className="between small">
                              <b className="login-name" dir="auto">{mine.length ? `${names}${mine.length > 2 ? ` +${mine.length - 2}` : ""}` : t("No ad accounts of its own")}</b>
                              {l.status === "connected" ? <span className="badge ok">{t("Connected")}</span> : l.status === "needs_auth" ? <span className="badge warn">{t("Reconnect needed")}</span> : <span className="badge bad">{t("Error")}</span>}
                            </div>
                            <div className="small muted">{mine.length === 1 ? t("1 ad account") : t("{n} ad accounts", { n: mine.length })} · {last ? t("updated {time}", { time: dateTime(last, timeZone, lang) }) : t("waiting for first sync")}</div>
                            {l.lastError && <div className="notice err small">{l.lastError}</div>}
                            {clientRows.length > 0 && (
                              <form action={setConnectionClient} className="row login-client" key={`${l.id}-${l.clientId ?? ""}`}>
                                <input type="hidden" name="id" value={l.id} />
                                <Select name="clientId" aria-label={t("Whose login is this?")} defaultValue={l.clientId ?? ""}>
                                  <option value="">{t("Agency login (several clients)")}</option>
                                  {clientRows.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                                </Select>
                                <button className="btn secondary sm" type="submit">{t("Save")}</button>
                              </form>
                            )}
                            <div className="row">
                              {available && <a className="btn secondary sm" href={`/api/connect/${p}?id=${l.id}`}>{t("Reconnect")}</a>}
                              <form action={disconnect}>
                                <input type="hidden" name="id" value={l.id} />
                                <button className="btn ghost sm" type="submit">{t("Disconnect")}</button>
                              </form>
                            </div>
                          </div>
                        );
                      })}
                      {!available ? (
                        <span className="small muted">{t("Coming soon — this integration is awaiting platform approval.")}</span>
                      ) : (
                        <form action={`/api/connect/${p}`} method="get" className={`stack ${logins.length ? "login" : ""}`} style={{ gap: 10 }}>
                          {clientRows.length > 0 && (
                            <label className="field small">
                              {t("Whose login is this?")}
                              <Select name="client" defaultValue="">
                                <option value="">{t("Agency login (several clients)")}</option>
                                {clientRows.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                              </Select>
                            </label>
                          )}
                          {c.regions && (
                            // Amazon: sign in on the store region the advertiser sells in.
                            <Select name="region" aria-label={t("Amazon region")} defaultValue={c.regions[0].key}>
                              {c.regions.map((r) => <option key={r.key} value={r.key}>{t(r.label)}</option>)}
                            </Select>
                          )}
                          <div><button className={`btn ${logins.length ? "secondary" : ""}`} type="submit">{logins.length ? t("Add another login") : t("Connect {platform}", { platform: short })}</button></div>
                          {logins.length > 0 && <p className="small subtle" style={{ margin: 0 }}>{t("Sign out of {platform} in this browser first, or it will use the same login again.", { platform: short })}</p>}
                        </form>
                      )}
                    </section>
                  );
                })}
              </div>
            ),
          },
          {
            id: "stores",
            label: t("Online stores"),
            content: <StoreConnections stores={storeRows} clientName={clientName} timeZone={timeZone} lang={lang} t={t} />,
          },
          {
            id: "delivery",
            label: t("Delivery apps"),
            content: (
              <div className="platforms">
                {MARKETPLACES.map((m) => {
                  const acc = accounts.find((a) => a.platform === m);
                  return (
                    <section key={m} className="card platform" id={m}>
                      <div className="meta-line">
                        <PlatformLogo id={m} />
                        <div style={{ flex: 1 }}>
                          <h2>{MARKET_LABEL[m]}</h2>
                          <div className="small muted">{t(MARKET_ABOUT[m])}</div>
                        </div>
                      </div>
                      <div className="between small">
                        <span className="row" style={{ gap: 6 }}><span className={`badge ${acc ? "ok" : "plain"}`}>{acc ? t("Reports imported") : t("Nothing imported yet")}</span>{outside(m)}</span>
                        {acc && <span className="muted">{t("{n} ad accounts", { n: acc.n })} · {acc.last ? t("updated {time}", { time: dateTime(acc.last, timeZone, lang) }) : ""}</span>}
                      </div>
                      <div className="small muted">
                        {m === "talabat" || m === "hungerstation"
                          ? t("Ads have no live connection, so you add the ads report here. Orders and sales can sync live with a Partner API key.")
                          : t("No live connection is offered, so you add its report here.")}
                      </div>
                      <div className="row">
                        <Link className={`btn ${acc ? "secondary" : ""}`} href="/app/import">{t("Import a report")}</Link>
                        {(m === "talabat" || m === "hungerstation") && <Link className="btn secondary" href={`/app/stores#${m}`}>{t("Connect orders")}</Link>}
                      </div>
                    </section>
                  );
                })}
              </div>
            ),
          },
          {
            id: "manual",
            label: t("Manual data"),
            content: (
              <div className="platforms">
                <section className="card platform">
                  <div className="meta-line">
                    <SourceIcon s="manual" tile size={40} />
                    <div style={{ flex: 1 }}>
                      <h2>{t("Anything else")}</h2>
                      <div className="small muted">{t("Influencers, LinkedIn, X, offline media, CRM sales — add them by hand or import a CSV.")}</div>
                    </div>
                  </div>
                  <div className="row">
                    <Link className="btn secondary" href="/app/manual">{t("Add manual data")}</Link>
                  </div>
                </section>
              </div>
            ),
          },
        ]}
      />

      <p className="small subtle">
        {ACTIONS_ENABLED
          ? t("We ask for read access to ad performance. The only change Pace can ever make is pausing or resuming a campaign or ad, and only from Controls, once you allow it. Disconnecting deletes the stored access token; past numbers stay until you delete them.")
          : t("We only read ad performance and never change your ads. Disconnecting deletes the stored access token; past numbers stay until you delete them.")}
      </p>
    </main>
  );
}
