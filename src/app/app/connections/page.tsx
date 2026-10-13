import { and, count, eq, max } from "drizzle-orm";
import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { getOrg, requireAdmin } from "@/lib/auth";
import { adAccounts, connections, getDb, PLATFORMS, type Platform } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { connectors } from "@/lib/platforms";
import { appConfigured } from "@/lib/platforms/types";
import { SOURCE_COLOR } from "@/lib/sources";
import { disconnect, syncNow } from "../actions";

export const dynamic = "force-dynamic";
// "Sync now" runs inside this page's server action.
export const maxDuration = 300;

const ABOUT: Record<Platform, { letter: string; body: string }> = {
  meta: { letter: "M", body: "Facebook & Instagram ad accounts you can access in Business Manager." },
  google: { letter: "G", body: "Every account under your Google Ads manager (MCC) account." },
  tiktok: { letter: "T", body: "Advertiser accounts in your TikTok Business Center." },
  snapchat: { letter: "S", body: "Ad accounts in your Snapchat Business organisation." },
  amazon: { letter: "a", body: "Sponsored Products, Brands and Display for every Amazon store you manage (Egypt, UAE, Saudi and more)." },
};

export default async function Connections({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const sp = await searchParams;
  const db = getDb();
  const [rows, accounts] = await Promise.all([
    db.select().from(connections).where(eq(connections.orgId, org.id)),
    db
      .select({ platform: adAccounts.platform, n: count(), last: max(adAccounts.lastSyncedAt) })
      .from(adAccounts)
      .where(eq(adAccounts.orgId, org.id))
      .groupBy(adAccounts.platform),
  ]);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">Data</span>
          <h1>Connections</h1>
          <p className="muted small">Sign in once per platform. Every ad account you manage is found automatically and refreshed every day.</p>
        </div>
        {rows.length > 0 && (
          <form action={syncNow}>
            <SubmitButton pendingText="Syncing… this can take a few minutes">Sync now</SubmitButton>
          </form>
        )}
      </div>

      {sp.connected && (
        <div className="notice ok" role="status">
          {connectors[sp.connected as Platform]?.label ?? "Platform"} connected — found {sp.n ?? "your"} ad account{sp.n === "1" ? "" : "s"}. Click “Sync now” to pull the numbers straight away.
        </div>
      )}
      {sp.err && <div className="notice err" role="status">That connection didn’t go through. The card below shows what went wrong.</div>}

      <div className="platforms">
        {PLATFORMS.map((p) => {
          const c = connectors[p];
          const row = rows.find((r) => r.platform === p);
          const acc = accounts.find((a) => a.platform === p);
          const available = appConfigured(c);
          const status = !row ? null : row.status === "connected" ? <span className="badge ok">Connected</span> : row.status === "needs_auth" ? <span className="badge warn">Reconnect needed</span> : <span className="badge bad">Error</span>;
          return (
            <section key={p} className="card platform" id={p}>
              <div className="meta-line">
                <span className="logo" style={{ background: SOURCE_COLOR[p] }} aria-hidden>{ABOUT[p].letter}</span>
                <div style={{ flex: 1 }}>
                  <h2>{c.label}</h2>
                  <div className="small muted">{ABOUT[p].body}</div>
                </div>
              </div>
              <div className="between small">
                {status ?? <span className="badge plain">Not connected</span>}
                {row && <span className="muted">{acc?.n ?? 0} ad accounts · {acc?.last ? `updated ${dateTime(acc.last, org.timezone)}` : "waiting for first sync"}</span>}
              </div>
              {row?.lastError && <div className="notice err small">{row.lastError}</div>}
              <div className="row">
                {!available ? (
                  <span className="small muted">Coming soon — this integration is awaiting platform approval.</span>
                ) : c.regions ? (
                  // Amazon: sign in on the store region the advertiser sells in.
                  <form action={`/api/connect/${p}`} method="get" className="row" style={{ alignItems: "center" }}>
                    <select name="region" aria-label="Amazon region" defaultValue={c.regions[0].key} style={{ maxWidth: 260 }}>
                      {c.regions.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                    </select>
                    <button className={`btn ${row ? "secondary" : ""}`} type="submit">{row ? "Reconnect" : `Connect ${c.label.split(" ")[0]}`}</button>
                  </form>
                ) : (
                  <Link className={`btn ${row ? "secondary" : ""}`} href={`/api/connect/${p}`} prefetch={false}>
                    {row ? "Reconnect" : `Connect ${c.label.split(" ")[0]}`}
                  </Link>
                )}
                {row && (
                  <form action={disconnect}>
                    <input type="hidden" name="platform" value={p} />
                    <button className="btn ghost" type="submit">Disconnect</button>
                  </form>
                )}
              </div>
            </section>
          );
        })}

        <section className="card platform">
          <div className="meta-line">
            <span className="logo" style={{ background: SOURCE_COLOR.manual }} aria-hidden>+</span>
            <div style={{ flex: 1 }}>
              <h2>Anything else</h2>
              <div className="small muted">Influencers, LinkedIn, X, offline media, CRM sales — add them by hand or import a CSV.</div>
            </div>
          </div>
          <div className="row">
            <Link className="btn secondary" href="/app/manual">Add manual data</Link>
          </div>
        </section>
      </div>

      <p className="small subtle">
        We only ask for read access to ad performance. We never change your campaigns or budgets. Disconnecting deletes the stored access token; past numbers stay until you delete them.
      </p>
    </main>
  );
}
