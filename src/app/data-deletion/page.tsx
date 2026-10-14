import { Contact, LegalPage } from "@/components/Legal";
import { rich } from "@/components/PublicChrome";
import { BRAND } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Data deletion") };
}

export default async function DataDeletion() {
  const t = await getT();
  const brand = BRAND.name;
  return (
    <LegalPage title={t("Data deletion instructions")}>
      <p>{t("You can remove the data {brand} holds about you or your ad accounts at any time.", { brand })}</p>
      <h2>{t("Remove one platform’s access")}</h2>
      <ul>
        <li>
          {rich(t("In {brand}, open {connections} and click {disconnect}. The stored access token is deleted immediately.", { brand }), {
            connections: <b>{t("Connections")}</b>,
            disconnect: <b>{t("Disconnect")}</b>,
          })}
        </li>
        <li>
          {t("You can also revoke access from the platform itself — for Meta, Settings & privacy → Settings → Business integrations (or Business Settings → Integrations); for Google, myaccount.google.com → Security → Third-party apps; for TikTok and Snapchat, the connected-apps section of their business centres; for Amazon, amazon.com → Your Account → Login with Amazon (or your regional Amazon site).")}
        </li>
      </ul>
      <h2>{t("Delete everything")}</h2>
      <p>
        {rich(t("The workspace owner can open {path}. This permanently deletes every client, ad account, synced number, manual entry, connection and login in that workspace."), {
          path: <b>{t("Settings → Delete workspace")}</b>,
        })}
      </p>
      <h2>{t("Ask us to delete it")}</h2>
      <p>
        {rich(t("If you can’t sign in, or you saw your data in someone else’s workspace, email {contact} with the email address or ad account ID involved. We confirm and complete deletion within 30 days."), {
          contact: <Contact />,
        })}
      </p>
    </LegalPage>
  );
}
