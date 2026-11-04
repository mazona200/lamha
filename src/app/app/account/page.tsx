import { eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { PersonalDesign } from "@/components/PersonalDesign";
import { Tabs } from "@/components/Tabs";
import { getOrg, requireSession } from "@/lib/auth";
import { getDb, users } from "@/lib/db";
import { emailReady } from "@/lib/email";
import { LANG_NAMES } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { changePassword, saveDigest, savePersonalDesign, sendTestDigest, setMyLanguage } from "../actions";
import { Select } from "@/components/Select";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Your account") };
}

export default async function AccountPage() {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const [me] = await getDb().select({ design: users.design, digest: users.digest, email: users.email, lang: users.lang }).from(users).where(eq(users.id, session.userId));
  const t = await getT();
  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <span className="eyebrow-line">{t("You")}</span>
          <h1>{t("Your account")}</h1>
          <p className="muted small">{t("Signed in as {name}", { name: session.name })}</p>
        </div>
      </div>

      <Tabs
        tabs={[
          {
            id: "preferences",
            label: t("Preferences"),
            content: (
              <div className="stack">
                <section className="card" style={{ maxWidth: 640 }}>
                  <div className="card-head">
                    <div>
                      <h2>{t("Language")}</h2>
                      <div className="sub">{t("Only you see this. Arabic switches the whole app to right-to-left.")}</div>
                    </div>
                  </div>
                  <div className="card-body">
                    <form action={setMyLanguage} className="row" style={{ alignItems: "end" }}>
                      <label className="field" style={{ flex: "1 1 220px" }}>
                        {t("Language")}
                        <Select name="lang" defaultValue={me?.lang ?? ""}>
                          <option value="">{t("Workspace default ({language})", { language: LANG_NAMES[org.lang] })}</option>
                          <option value="en" lang="en">{LANG_NAMES.en}</option>
                          <option value="ar" lang="ar">{LANG_NAMES.ar}</option>
                        </Select>
                      </label>
                      <button className="btn" type="submit">{t("Save")}</button>
                    </form>
                  </div>
                </section>
                <section className="card" style={{ maxWidth: 640 }}>
                  <div className="card-head">
                    <div>
                      <h2>{t("Morning summary")}</h2>
                      <div className="sub">{t("An email to {email} after the daily sync: yesterday’s numbers, what needs attention and the biggest clients.", { email: me?.email ?? "" })}</div>
                    </div>
                  </div>
                  <div className="card-body stack" style={{ gap: 14 }}>
                    {!emailReady() && <p className="notice warn small">{t("Email sending isn’t switched on for this app yet, so nothing is sent for now. Your choice is saved and starts working once it is.")}</p>}
                    <ActionForm action={saveDigest}>
                      <label className="row" style={{ alignItems: "center", gap: 8 }}>
                        <input type="checkbox" name="digest" defaultChecked={me?.digest ?? false} />
                        <span>{t("Email me a morning summary")}</span>
                      </label>
                      <button className="btn sm" type="submit">{t("Save")}</button>
                    </ActionForm>
                    <ActionForm action={sendTestDigest}>
                      <Link href="/app/account/digest" className="btn secondary sm">{t("Preview")}</Link>
                      <button className="btn ghost sm" type="submit">{t("Send me one now")}</button>
                    </ActionForm>
                  </div>
                </section>
              </div>
            ),
          },
          {
            id: "appearance",
            label: t("Appearance"),
            content: (
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>{t("Appearance")}</h2>
                    <div className="sub">{t("Your own theme, colour and style. Anything left on “Default” follows {name}’s design.", { name: org.name })}</div>
                  </div>
                </div>
                <div className="card-body">
                  <PersonalDesign
                    initial={me?.design ?? { theme: null, color: null }}
                    agency={{ theme: org.theme, color: org.brandColor, style: org.style }}
                    workspace={org.name}
                    logo={org.logo}
                    action={savePersonalDesign}
                  />
                </div>
              </section>
            ),
          },
          {
            id: "password",
            label: t("Password"),
            content: (
              <section className="card" style={{ maxWidth: 480 }}>
                <div className="card-head">
                  <h2>{t("Change password")}</h2>
                </div>
                <div className="card-body">
                  <ActionForm action={changePassword} className="stack" resetOnSuccess>
                    <label className="field">
                      {t("Current password")}
                      <input name="current" type="password" autoComplete="current-password" required />
                    </label>
                    <label className="field">
                      <span>{t("New password")} <span className="hint">{t("(10+ characters)")}</span></span>
                      <input name="next" type="password" autoComplete="new-password" minLength={10} required />
                    </label>
                    <div>
                      <button className="btn" type="submit">{t("Change password")}</button>
                    </div>
                  </ActionForm>
                </div>
              </section>
            ),
          },
        ]}
      />
    </main>
  );
}
