import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { DesignPicker } from "@/components/DesignPicker";
import { getOrg, requireAdmin } from "@/lib/auth";
import { SITE, CURRENCIES, TIMEZONES } from "@/lib/config";
import { LANG_NAMES, LANGS } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { count, eq } from "drizzle-orm";
import { PackageBuilder } from "@/components/PackageBuilder";
import { Tabs } from "@/components/Tabs";
import { adAccounts, clients, getDb, stores } from "@/lib/db";
import { cleanPackage, DEFAULT_PACKAGE, PACKAGE_SOURCES, sourceOfPlatform, type PackageSource } from "@/lib/plans";
import { deleteWorkspace, saveBilling, saveDesign, savePlan, setWorkspaceLanguage, updateWorkspace } from "../actions";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Settings") };
}
// Changing currency re-converts every stored amount.
export const maxDuration = 300;

export default async function Settings() {
  const s = await requireAdmin();
  const org = await getOrg(s.orgId);
  const t = await getT();
  const [pwBefore, pwAfter = ""] = t("Your own password is under {link}.").split("{link}");
  const pkg = cleanPackage(org.package);
  const [[{ n: clientCount }], used, [{ n: storeCount }]] = await Promise.all([
    getDb().select({ n: count() }).from(clients).where(eq(clients.orgId, org.id)),
    getDb().selectDistinct({ p: adAccounts.platform }).from(adAccounts).where(eq(adAccounts.orgId, org.id)),
    getDb().select({ n: count() }).from(stores).where(eq(stores.orgId, org.id)),
  ]);
  // Platforms with data that the package doesn't include (fine during the beta).
  const inUse = new Set(used.map((u) => sourceOfPlatform(u.p)).filter((x): x is PackageSource => x != null));
  if (storeCount) inUse.add("stores");
  const outside = pkg ? [...inUse].filter((k) => !pkg.platforms.includes(k)) : [];
  const label = (k: PackageSource) => t(PACKAGE_SOURCES.find((s) => s.key === k)!.label);

  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("Workspace")}</span>
          <h1>{t("Settings")}</h1>
          <p className="muted small">{pwBefore}<Link href="/app/account">{t("Your account")}</Link>{pwAfter}</p>
        </div>
      </div>

      <Tabs
        tabs={[
          {
            id: "general",
            label: t("General"),
            content: (
              <div className="stack">
                <div className="grid-2" style={{ alignItems: "start" }}>
                  <section className="card">
                    <div className="card-head">
                      <div>
                        <h2>{t("Workspace")}</h2>
                        {!SITE.isPrivate && <div className="sub">{t("Free during beta")}</div>}
                      </div>
                    </div>
                    <div className="card-body">
                      <ActionForm action={updateWorkspace} className="stack">
                        <label className="field">
                          {t("Agency name")}
                          <input name="name" defaultValue={org.name} required />
                        </label>
                        <div className="row">
                          <label className="field" style={{ flex: "1 1 160px" }}>
                            <span>{t("Reporting currency")} <span className="hint">{t("(all amounts)")}</span></span>
                            <Select name="currency" defaultValue={org.currency}>
                              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                            </Select>
                          </label>
                          <label className="field" style={{ flex: "1 1 160px" }}>
                            <span>{t("Timezone")} <span className="hint">{t("(defines “today”)")}</span></span>
                            <Select name="timezone" defaultValue={org.timezone}>
                              {TIMEZONES.map((tz) => <option key={tz}>{tz}</option>)}
                            </Select>
                          </label>
                        </div>
                        <div>
                          <button className="btn" type="submit">{t("Save changes")}</button>
                        </div>
                      </ActionForm>
                    </div>
                  </section>
                  <section className="card">
                    <div className="card-head">
                      <div>
                        <h2>{t("Workspace language")}</h2>
                        <div className="sub">{t("The default for teammates who haven’t picked their own, and for client logins.")}</div>
                      </div>
                    </div>
                    <div className="card-body">
                      <form action={setWorkspaceLanguage} className="row" style={{ alignItems: "end" }}>
                        <label className="field" style={{ flex: "1 1 180px" }}>
                          {t("Language")}
                          <Select name="lang" defaultValue={org.lang}>
                            {LANGS.map((l) => (
                              <option key={l} value={l} lang={l}>{LANG_NAMES[l]}</option>
                            ))}
                          </Select>
                        </label>
                        <button className="btn" type="submit">{t("Save")}</button>
                      </form>
                    </div>
                  </section>
                </div>
                {s.role === "owner" && (
                  <section className="card" style={{ borderColor: "color-mix(in oklab, var(--bad) 40%, var(--border))" }}>
                    <div className="card-head">
                      <div>
                        <h2>{t("Delete workspace")}</h2>
                        <div className="sub">{t("Permanently deletes every client, number, connection and login in “{name}”.", { name: org.name })}</div>
                      </div>
                    </div>
                    <div className="card-body">
                      <ActionForm action={deleteWorkspace}>
                        <label className="field" style={{ flex: "1 1 220px" }}>
                          {t("Type the workspace name to confirm")}
                          <input name="confirm" autoComplete="off" required />
                        </label>
                        <button className="btn danger" type="submit">{t("Delete workspace")}</button>
                      </ActionForm>
                    </div>
                  </section>
                )}
              </div>
            ),
          },
          // dblshot has no packages or billing.
          ...(SITE.isPrivate ? [] : [{
            id: "package",
            label: t("Package"),
            content: (
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>{t("Package")}</h2>
                    <div className="sub">
                      {pkg
                        ? t("{clients} of {max} clients · {platforms}", { clients: clientCount, max: pkg.clients, platforms: pkg.platforms.map(label).join(", ") })
                        : t("No package picked yet. Choose the platforms you run and how many clients you manage.")}
                    </div>
                  </div>
                </div>
                <div className="card-body stack">
                  {pkg && (clientCount > pkg.clients || outside.length > 0) && (
                    <div className="notice warn">
                      {clientCount > pkg.clients && t("You have more clients than this package covers.")} {outside.length > 0 && t("You also have data from {platforms}, which isn't in it.", { platforms: outside.map(label).join(", ") })}{" "}
                      {t("That's fine during the beta; adjust it here before billing starts.")}
                    </div>
                  )}
                  <ActionForm action={savePlan} className="stack settings-pkg">
                    <PackageBuilder initial={pkg ?? { ...DEFAULT_PACKAGE, platforms: inUse.size ? PACKAGE_SOURCES.map((s) => s.key).filter((k) => inUse.has(k)) : DEFAULT_PACKAGE.platforms, clients: Math.max(1, clientCount) }} />
                    <div><button className="btn" type="submit">{t("Save package")}</button></div>
                  </ActionForm>
                  <p className="small subtle" style={{ margin: 0 }}>{t("Every package is free while we're in beta. We'll tell you well before billing starts.")}</p>
                </div>
              </section>
            ),
          }]),
          {
            id: "design",
            label: t("Design"),
            content: (
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>{t("Design")}</h2>
                    <div className="sub">{t("Your logo — your team and every client login see it.")}</div>
                  </div>
                </div>
                <div className="card-body">
                  <DesignPicker action={saveDesign} initial={{ theme: org.theme, color: org.brandColor, logo: org.logo, style: org.style }} workspace={org.name} submitLabel={t("Save design")} />
                </div>
              </section>
            ),
          },
          {
            id: "billing",
            label: t("Billing"),
            content: (
              <div style={{ maxWidth: 720 }}>
                <section className="card">
                  <div className="card-head">
                    <div>
                      <h2>{t("Billing details")}</h2>
                      <div className="sub">{t("Printed on every invoice you create under Invoices.")}</div>
                    </div>
                  </div>
                  <div className="card-body">
                    <ActionForm action={saveBilling} className="stack">
                      <label className="field">
                        {t("Company legal name")}
                        <input name="legalName" defaultValue={org.billing?.legalName ?? ""} placeholder={org.name} />
                      </label>
                      <label className="field">
                        {t("Address")}
                        <textarea name="address" rows={2} defaultValue={org.billing?.address ?? ""} />
                      </label>
                      <div className="row">
                        <label className="field" style={{ flex: "1 1 140px" }}>
                          {t("Tax ID / commercial registry")}
                          <input name="taxId" defaultValue={org.billing?.taxId ?? ""} />
                        </label>
                        <label className="field" style={{ flex: "0 1 100px" }}>
                          {t("Tax %")}
                          <input name="taxPercent" inputMode="decimal" defaultValue={org.billing?.taxPercent ?? ""} placeholder="14" />
                        </label>
                        <label className="field" style={{ flex: "0 1 120px" }}>
                          {t("Pay within (days)")}
                          <input name="dueDays" inputMode="numeric" defaultValue={org.billing?.dueDays ?? ""} placeholder="14" />
                        </label>
                      </div>
                      <label className="field">
                        {t("Bank / payment details")}
                        <textarea name="bank" rows={3} defaultValue={org.billing?.bank ?? ""} placeholder={t("Bank, account name, IBAN, InstaPay…")} />
                      </label>
                      <label className="field">
                        {t("Footer note")} <span className="hint">{t("(optional)")}</span>
                        <input name="footer" defaultValue={org.billing?.footer ?? ""} placeholder={t("Thank you for your business.")} />
                      </label>
                      <div><button className="btn" type="submit">{t("Save billing details")}</button></div>
                    </ActionForm>
                  </div>
                </section>
              </div>
            ),
          },
        ]}
      />
    </main>
  );
}
