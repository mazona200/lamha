import Link from "next/link";
import { STORE_KINDS, type StoreKind } from "@/lib/db";
import { dateTime } from "@/lib/format";
import type { Lang, T } from "@/lib/i18n";
import { storeConnectors } from "@/lib/stores";
import { PlatformLogo } from "./PlatformLogo";
import { storeAppConfigured } from "@/lib/stores/types";

const STORE_ABOUT: Record<StoreKind, string> = {
  shopify: "Order totals from a client’s Shopify store. Paste an Admin API token, or an app’s Client ID and secret.",
  woocommerce: "Order totals from a client’s WooCommerce store, with a read-only REST API key.",
  salla: "Order totals from a client’s Salla store. The store owner signs in and approves read access.",
  zid: "Order totals from a client’s Zid store. The store owner signs in and approves read access.",
  talabat: "Orders and sales from a client’s Talabat branches, with a Partner API key from the Talabat Partner Portal.",
  hungerstation: "Orders and sales from a client’s HungerStation branches, with a Partner API key from the HungerStation Partner Portal.",
};
export type StoreCard = { id: number; kind: StoreKind; name: string; clientId: number; status: string; lastError: string | null; lastSyncedAt: Date | null };

// Online stores (true ROAS) as cards on the Connections page. Adding and
// managing happens on Stores & true ROAS; these cards link there.
export function StoreConnections({ stores, clientName, timeZone, lang, t }: { stores: StoreCard[]; clientName: Map<number, string>; timeZone: string; lang: Lang; t: T }) {
  return (
    <>
      <p className="muted small" style={{ margin: "0 0 14px" }}>{t("Connect each client’s store to see true ROAS: what the ads really sold, after cancellations and returns. Read-only.")}</p>
      <div className="platforms">
        {STORE_KINDS.map((k) => {
          const c = storeConnectors[k];
          const mine = stores.filter((x) => x.kind === k);
          const bad = mine.filter((x) => x.status !== "connected");
          const ready = k === "shopify" || k === "woocommerce" || k === "talabat" || k === "hungerstation" || storeAppConfigured(c);
          const href = `/app/stores#${k}`;
          return (
            <section key={k} className="card platform" id={`store-${k}`}>
              <div className="meta-line">
                <PlatformLogo id={k} />
                <div style={{ flex: 1 }}>
                  <h2>{c.label} {k === "zid" && <span className="badge plain">{t("Beta")}</span>}</h2>
                  <div className="small muted">{t(STORE_ABOUT[k])}</div>
                </div>
              </div>
              <div className="between small">
                <span className="row" style={{ gap: 6 }}>
                  {!mine.length ? <span className="badge plain">{t("Not connected")}</span> : bad.length ? <span className="badge warn">{t("Reconnect needed")}</span> : <span className="badge ok">{t("Connected")}</span>}
                </span>
                {mine.length > 0 && <span className="muted">{t(mine.length === 1 ? "{n} store" : "{n} stores", { n: mine.length })}</span>}
              </div>
              {mine.length > 0 && (
                <ul className="store-list small">
                  {mine.slice(0, 4).map((x) => (
                    <li key={x.id}>
                      <span className="truncate"><b>{x.name}</b> <span className="muted">· {clientName.get(x.clientId) ?? "–"}</span></span>
                      <span className="muted">{x.status !== "connected" ? t("needs attention") : x.lastSyncedAt ? t("updated {time}", { time: dateTime(x.lastSyncedAt, timeZone, lang) }) : t("waiting for first sync")}</span>
                    </li>
                  ))}
                  {mine.length > 4 && <li className="muted">{t("…and {n} more", { n: mine.length - 4 })}</li>}
                </ul>
              )}
              {bad[0]?.lastError && <div className="notice err small">{bad[0].lastError}</div>}
              <div className="row">
                {ready ? (
                  <>
                    <Link className={`btn ${mine.length ? "secondary" : ""}`} href={href}>{mine.length ? t("Add another store") : t("Connect {platform}", { platform: c.label })}</Link>
                    {mine.length > 0 && <Link className="btn ghost" href={href}>{t("Manage")}</Link>}
                  </>
                ) : (
                  <span className="small muted">{t("Coming soon — this integration is awaiting platform approval.")}</span>
                )}
              </div>
            </section>
          );
        })}
      </div>


    </>
  );
}
