import { count as sqlCount, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import { loadSecrets } from "@/lib/connections";
import { adAccounts, connections, getDb, PLATFORMS, type Platform } from "@/lib/db";
import { connectors } from "@/lib/platforms";
import { disconnect, saveSetup, syncNow } from "../actions";

export const dynamic = "force-dynamic";
// "Sync now" runs inside this page's server action.
export const maxDuration = 300;

const STEPS: Record<Platform, React.ReactNode[]> = {
  meta: [
    <>In <b>business.facebook.com</b> → Settings → Users → <b>System users</b>, add a system user with the <b>Admin</b> role.</>,
    <>Click <b>Assign assets</b> → Ad accounts → select <b>every client ad account</b> → allow “View performance”.</>,
    <>Click <b>Generate new token</b>, pick your app (create a “Business” app at developers.facebook.com if you have none), tick <code>ads_read</code>, <code>business_management</code>, <code>read_insights</code>, and set expiry to <b>Never</b>.</>,
    <>Paste the token below. New ad accounts you assign to this system user later are picked up automatically.</>,
  ],
  google: [
    <>In your <b>manager (MCC) account</b> → Tools → <b>API Center</b>, copy the developer token (it needs <b>Basic access</b>).</>,
    <>In <b>console.cloud.google.com</b>: create a project, enable the <b>Google Ads API</b>, set up the OAuth consent screen, then create an <b>OAuth client ID</b> (Web application) with the redirect URI below.</>,
    <>Paste the three values, save, then click <b>Connect</b> and sign in with the Google account that manages your MCC. Every client account under the MCC is included.</>,
  ],
  tiktok: [
    <>At <b>business-api.tiktok.com</b> → My Apps, create an app with <b>Ad Account Management</b> and <b>Reporting</b> permissions, and set the advertiser redirect URL to the one below.</>,
    <>Once TikTok approves the app, paste the App ID and secret, save, then click <b>Connect</b> and authorise <b>all</b> your Business Center ad accounts.</>,
  ],
  snapchat: [
    <>At <b>business.snapchat.com</b> → Business Details → <b>OAuth Apps</b>, create an app with the redirect URI below.</>,
    <>Paste the client ID and secret, save, then click <b>Connect</b> with a Snapchat login that can see all your clients’ ad accounts.</>,
  ],
};

function statusBadge(status: string | undefined) {
  if (status === "connected") return <span className="status ok">Connected</span>;
  if (status === "needs_auth") return <span className="status warn">Needs sign-in</span>;
  if (status === "error") return <span className="status bad">Error</span>;
  return <span className="status">Not set up</span>;
}

export default async function Connections({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const db = getDb();
  const rows = await db.select().from(connections);
  const accountCounts = await db
    .select({ platform: adAccounts.platform, n: sqlCount() })
    .from(adAccounts)
    .groupBy(adAccounts.platform);

  const cards = await Promise.all(
    PLATFORMS.map(async (p) => {
      const row = rows.find((r) => r.platform === p);
      const secrets = row ? await loadSecrets(p) : {};
      return { p, row, secrets, accounts: accountCounts.find((a) => a.platform === p)?.n ?? 0 };
    }),
  );

  return (
    <main>
      <div className="page-head">
        <div>
          <h1>Connections</h1>
          <p className="muted">Connect each ad platform once. Data then syncs automatically every morning.</p>
        </div>
        <form action={syncNow}>
          <SubmitButton pendingText="Syncing… (up to a few minutes)">Sync now</SubmitButton>
        </form>
      </div>

      {sp.ok && <div className="notice ok">Connected. Found {sp.n} ad account{sp.n === "1" ? "" : "s"}. Click “Sync now” to pull the data straight away.</div>}
      {sp.connected && <div className="notice ok">{connectors[sp.connected as Platform]?.label ?? "Platform"} connected. Click “Sync now” to pull the data straight away.</div>}
      {sp.saved && <div className="notice">Saved. Now click “Connect” to sign in.</div>}
      {sp.err && <div className="notice err">That didn’t work — see the error on the card below.</div>}

      {cards.map(({ p, row, secrets, accounts }) => {
        const c = connectors[p];
        const redirectUri = `${origin}/api/connect/${p}/callback`;
        const hasAppCreds = c.setupFields.every((f) => secrets[f.key]);
        return (
          <section key={p} className="card stack" id={p}>
            <div className="card-head" style={{ marginBottom: 0 }}>
              <h2>{c.label}</h2>
              <span className="row" style={{ gap: 14 }}>
                {row?.status === "connected" && <span className="muted small">{accounts} ad accounts</span>}
                {statusBadge(row?.status)}
              </span>
            </div>
            {row?.lastError && <div className="notice err small">{row.lastError}</div>}
            <ol className="muted" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
              {STEPS[p].map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {c.oauth && (
              <div className="small">
                Redirect URI: <code className="copy">{redirectUri}</code>
              </div>
            )}
            <form action={saveSetup} className="row">
              <input type="hidden" name="platform" value={p} />
              {c.setupFields.map((f) => (
                <label key={f.key} className="field" style={{ flex: "1 1 220px" }}>
                  {f.label}
                  <input
                    name={f.key}
                    type={f.secret ? "password" : "text"}
                    autoComplete="off"
                    placeholder={secrets[f.key] ? (f.secret ? "Saved — leave blank to keep" : String(secrets[f.key])) : ""}
                    defaultValue={!f.secret && secrets[f.key] ? String(secrets[f.key]) : undefined}
                  />
                </label>
              ))}
              <SubmitButton className="btn ghost" pendingText="Checking…">{c.oauth ? "Save" : "Save & check"}</SubmitButton>
            </form>
            <div className="row">
              {c.oauth && (
                hasAppCreds ? (
                  <a className="btn gold" href={`/api/connect/${p}`}>
                    {row?.status === "connected" ? "Reconnect" : "Connect"} {c.label}
                  </a>
                ) : (
                  <span className="muted small">Save the app details above to enable “Connect”.</span>
                )
              )}
              {row && (
                <form action={disconnect}>
                  <input type="hidden" name="platform" value={p} />
                  <button className="btn danger" type="submit">Disconnect</button>
                </form>
              )}
            </div>
          </section>
        );
      })}
    </main>
  );
}
