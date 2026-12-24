import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { FilterBar } from "@/components/FilterBar";
import { SubmitButton } from "@/components/SubmitButton";
import { TruthCard } from "@/components/TruthCard";
import { getOrg, requireAdmin } from "@/lib/auth";
import { clients, getDb, stores } from "@/lib/db";
import { dateTime, money, pct, ratio } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { parseRange, RANGE_PRESETS } from "@/lib/queries";
import { storeConnectors } from "@/lib/stores";
import { storeAppConfigured } from "@/lib/stores/types";
import { lossRate, overclaim, platformRoas, sumTruth, trueRoas, truthByClient, unsettled } from "@/lib/truth";
import { connectHungerStation, connectShopify, connectTalabat, connectWoo, deleteStore, syncOneStore } from "./actions";
import { HUNGERSTATION_MARKETS } from "@/lib/stores/hungerstation";
import { TALABAT_MARKETS } from "@/lib/stores/talabat";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";
// Connecting a store pulls 90 days of orders inside the action.
export const maxDuration = 300;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Stores & true ROAS") };
}

export default async function Stores({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const sp = await searchParams;
  const db = getDb();
  const range = parseRange(sp, org.timezone, "30d", lang);
  const [clientList, list] = await Promise.all([
    db.select({ id: clients.id, name: clients.name, slug: clients.slug }).from(clients).where(eq(clients.orgId, org.id)).orderBy(asc(clients.name)),
    db.select().from(stores).where(eq(stores.orgId, org.id)).orderBy(asc(stores.name)),
  ]);
  const truth = list.length ? await truthByClient(org.id, range.from, range.to) : new Map();
  const nameOf = new Map(clientList.map((c) => [c.id, c]));
  const rows = [...truth.entries()].map(([id, tr]) => ({ client: nameOf.get(id), tr })).filter((r) => r.client).sort((a, b) => b.tr.spend - a.tr.spend);
  const cur = org.currency;
  // No client yet: the forms still show (so agencies see what each needs) but stay disabled.
  const locked = clientList.length === 0;
  const clientSelect = (
    <label className="field" style={{ flex: "1 1 180px" }}>
      {t("Client")}
      <Select name="clientId" required defaultValue="">
        <option value="" disabled>{locked ? t("Add a client first") : t("Choose…")}</option>
        {clientList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </label>
  );

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Data")}</span>
          <h1>{t("Stores & true ROAS")}</h1>
          <p className="muted small">
            {t("Connect each client's online store to see what the ads really sold: orders kept after cancellations and returns, against what the ad platforms claim. Read-only, synced every day.")}
          </p>
        </div>
      </div>

      {sp.connected && <div className="notice ok" role="status">{t("Connected {store}: {n} orders from the last 90 days.", { store: sp.connected, n: sp.n ?? "0" })}</div>}
      {sp.err && <div className="notice err" role="status">{t("That store connection didn’t go through. Try again, or check the store’s card below.")}</div>}

      {list.length > 0 && (
        <>
          <FilterBar range={range} presets={RANGE_PRESETS} clients={[]} sources={[]} showClients={false} />
          <TruthCard truth={sumTruth(truth.values())} currency={cur} t={t} unsettled={unsettled(range, org.timezone)} title={t("True ROAS · all clients with a store")} />
          <section className="card">
            <div className="card-head">
              <div>
                <h2>{t("By client")}</h2>
                <div className="sub">{t("Platform ROAS is what the ads report. True ROAS is kept store sales ÷ ad spend.")}</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t("Client")}</th>
                    <th scope="col" className="r">{t("Ad spend")}</th>
                    <th scope="col" className="r">{t("Platform ROAS")}</th>
                    <th scope="col" className="r">{t("True ROAS")}</th>
                    <th scope="col" className="r">{t("Cancelled or returned")}</th>
                    <th scope="col" className="r">{t("Ads over-claim by")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ client, tr }) => {
                    const o = overclaim(tr);
                    return (
                      <tr key={client!.id}>
                        <td><Link href={`/app/clients/${client!.slug}`}>{client!.name}</Link></td>
                        <td className="r">{money(tr.spend, cur)}</td>
                        <td className="r">{ratio(platformRoas(tr))}</td>
                        <td className="r"><b>{ratio(trueRoas(tr))}</b></td>
                        <td className="r">{pct(lossRate(tr), 0)}</td>
                        <td className={`r ${o > 0.25 ? "bad-text" : ""}`}>{Number.isFinite(o) ? (o > 0 ? `+${Math.round(o * 100)}%` : t("no")) : "–"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="card">
        <div className="card-head">
          <div>
            <h2>{t("Connected stores")}</h2>
            <div className="sub">{list.length ? t("{n} stores", { n: list.length }) : t("None yet. Add one below.")}</div>
          </div>
        </div>
        {list.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t("Store")}</th>
                  <th scope="col">{t("Client")}</th>
                  <th scope="col">{t("Status")}</th>
                  <th scope="col"><span className="sr-only">{t("Actions")}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((st) => (
                  <tr key={st.id}>
                    <td>
                      <div className="truncate"><b>{st.name}</b></div>
                      <div className="cell-sub truncate">{storeConnectors[st.kind].label} · {st.currency} · {st.domain}</div>
                    </td>
                    <td>{nameOf.get(st.clientId)?.name ?? "–"}</td>
                    <td>
                      <span className={`badge ${st.status === "connected" ? "ok" : st.status === "needs_auth" ? "warn" : "bad"}`}>
                        {st.status === "connected" ? t("Connected") : st.status === "needs_auth" ? t("Reconnect needed") : t("Error")}
                      </span>
                      <div className="cell-sub">{st.lastSyncedAt ? t("updated {time}", { time: dateTime(st.lastSyncedAt, org.timezone, lang) }) : t("waiting for first sync")}</div>
                      {st.lastError && <div className="cell-sub bad-text">{st.lastError}</div>}
                    </td>
                    <td className="r">
                      <div className="row" style={{ justifyContent: "flex-end" }}>
                        <form action={syncOneStore}>
                          <input type="hidden" name="id" value={st.id} />
                          <SubmitButton className="btn ghost sm" pendingText={t("Syncing…")}>{t("Sync now")}</SubmitButton>
                        </form>
                        <form action={deleteStore}>
                          <input type="hidden" name="id" value={st.id} />
                          <button className="btn ghost sm" type="submit" aria-label={t("Remove {store}", { store: st.name })}>{t("Remove")}</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {locked && (
        <div className="notice warn">
          {t("Every store belongs to a client. Add one first, then connect their store below.")} <Link href="/app/team">{t("Add a client →")}</Link>
        </div>
      )}
        <div className="grid-2" style={{ alignItems: "start" }}>
          <section className="card" id="shopify">
            <div className="card-head">
              <div>
                <h2>{t("Shopify")}</h2>
                <div className="sub">{t("Needs read access to orders (read_orders). Add read_all_orders to look back more than 60 days.")}</div>
              </div>
            </div>
            <div className="card-body">
              <ActionForm action={connectShopify} className="stack" resetOnSuccess>
                <fieldset className="stack bare-fieldset" disabled={locked}>
                <div className="row">
                  {clientSelect}
                  <label className="field" style={{ flex: "1 1 200px" }}>
                    {t("Store address")}
                    <input name="shop" required placeholder="my-store.myshopify.com" autoComplete="off" />
                  </label>
                </div>
                <label className="field">
                  <span>{t("Admin API access token")} <span className="hint">{t("(shpat_…, from an existing custom app)")}</span></span>
                  <input name="token" type="password" autoComplete="off" />
                </label>
                <p className="small muted" style={{ margin: 0 }}>{t("Or, for an app made in Shopify's Dev Dashboard, its Client ID and secret:")}</p>
                <div className="row">
                  <label className="field" style={{ flex: "1 1 160px" }}>
                    {t("Client ID")}
                    <input name="appClientId" autoComplete="off" />
                  </label>
                  <label className="field" style={{ flex: "1 1 160px" }}>
                    {t("Client secret")}
                    <input name="appClientSecret" type="password" autoComplete="off" />
                  </label>
                </div>
                <div><SubmitButton pendingText={t("Connecting… pulling 90 days of orders")}>{t("Connect Shopify")}</SubmitButton></div>
              </fieldset>
              </ActionForm>
            </div>
          </section>

          <section className="card" id="woocommerce">
            <div className="card-head">
              <div>
                <h2>{t("WooCommerce")}</h2>
                <div className="sub">{t("WooCommerce → Settings → Advanced → REST API → Add key, with Read permission.")}</div>
              </div>
            </div>
            <div className="card-body">
              <ActionForm action={connectWoo} className="stack" resetOnSuccess>
                <fieldset className="stack bare-fieldset" disabled={locked}>
                <div className="row">
                  {clientSelect}
                  <label className="field" style={{ flex: "1 1 200px" }}>
                    {t("Store address")}
                    <input name="url" required placeholder="https://shop.example.com" autoComplete="off" />
                  </label>
                </div>
                <div className="row">
                  <label className="field" style={{ flex: "1 1 160px" }}>
                    {t("Consumer key")}
                    <input name="key" required placeholder="ck_…" autoComplete="off" />
                  </label>
                  <label className="field" style={{ flex: "1 1 160px" }}>
                    {t("Consumer secret")}
                    <input name="secret" type="password" required placeholder="cs_…" autoComplete="off" />
                  </label>
                </div>
                <div><SubmitButton pendingText={t("Connecting… pulling 90 days of orders")}>{t("Connect WooCommerce")}</SubmitButton></div>
              </fieldset>
              </ActionForm>
            </div>
          </section>

          {([
            { kind: "talabat", label: "Talabat", action: connectTalabat, markets: TALABAT_MARKETS },
            { kind: "hungerstation", label: "HungerStation", action: connectHungerStation, markets: HUNGERSTATION_MARKETS },
          ] as const).map((dh) => (
            <section key={dh.kind} className="card" id={dh.kind}>
              <div className="card-head">
                <div>
                  <h2>{dh.label}</h2>
                  <div className="sub">{t("{platform} Partner Portal → Shop Integrations Plugin. One key covers every branch of the chain. Order history goes back 60 days.", { platform: dh.label })}</div>
                </div>
              </div>
              <div className="card-body">
                <details className="how-to small">
                  <summary>{t("Where to find these")}</summary>
                  <ol>
                    <li>{t("The brand signs in to its {platform} Partner Portal and opens All Settings → Shop Integrations Plugin.", { platform: dh.label })}</li>
                    <li>{t("They generate a Client ID and Client secret. The secret is shown only once.")}</li>
                    <li>{t("The Chain ID is in that page's web address, or their account manager can share it.")}</li>
                    <li>{t("Branch codes are each branch's short code on {platform}, e.g. naez. The account manager can list them.", { platform: dh.label })}</li>
                    <li>{t("No Shop Integrations Plugin? Ask the {platform} account manager to turn on Partner API access.", { platform: dh.label })}</li>
                  </ol>
                </details>
                <ActionForm action={dh.action} className="stack" resetOnSuccess>
                <fieldset className="stack bare-fieldset" disabled={locked}>
                  <div className="row">
                    {clientSelect}
                    {Object.keys(dh.markets).length > 1 && (
                      <label className="field" style={{ flex: "1 1 160px" }}>
                        {t("Country")}
                        <Select name="country" required defaultValue="">
                          <option value="" disabled>{t("Choose…")}</option>
                          {Object.entries(dh.markets).map(([value, m]) => <option key={value} value={value}>{t(m.name)}</option>)}
                        </Select>
                      </label>
                    )}
                  </div>
                  <div className="row">
                    <label className="field" style={{ flex: "1 1 160px" }}>
                      {t("Client ID")}
                      <input name="dhClientId" required autoComplete="off" />
                    </label>
                    <label className="field" style={{ flex: "1 1 160px" }}>
                      {t("Client secret")}
                      <input name="dhClientSecret" type="password" required autoComplete="off" />
                    </label>
                  </div>
                  <div className="row">
                    <label className="field" style={{ flex: "1 1 160px" }}>
                      {t("Chain ID")}
                      <input name="chainId" required autoComplete="off" />
                    </label>
                    <label className="field" style={{ flex: "1 1 160px" }}>
                      <span>{t("Branch codes")} <span className="hint">{t("(separated by commas)")}</span></span>
                      <input name="vendors" required placeholder="naez, urd8" autoComplete="off" />
                    </label>
                  </div>
                  <div><SubmitButton pendingText={t("Connecting… pulling 60 days of orders")}>{t("Connect {platform}", { platform: dh.label })}</SubmitButton></div>
                </fieldset>
              </ActionForm>
              </div>
            </section>
          ))}

          {(["salla", "zid"] as const).map((k) => {
            const c = storeConnectors[k];
            const ready = storeAppConfigured(c);
            return (
              <section key={k} className="card" id={k}>
                <div className="card-head">
                  <div>
                    <h2>{c.label} {k === "zid" && <span className="badge plain">{t("Beta")}</span>}</h2>
                    <div className="sub">{t("Sign in with the store owner's {platform} account and approve read access to orders.", { platform: c.label })}</div>
                  </div>
                </div>
                <div className="card-body">
                  {ready ? (
                    <form action={`/api/store/${k}`} method="get" className="row" style={{ alignItems: "end" }}>
                      {clientSelect}
                      <button className="btn" type="submit" disabled={locked}>{t("Connect {platform}", { platform: c.label })}</button>
                    </form>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>{t("Coming soon — this integration is awaiting platform approval.")}</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>

      <p className="small subtle">
        {t("AdNexus only reads order dates, totals, cancellations and refunds. No customer names, phones or addresses are stored. Access keys are encrypted.")}
      </p>
    </main>
  );
}
