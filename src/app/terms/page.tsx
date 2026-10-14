import Link from "next/link";
import { Contact, LegalPage, OPERATOR } from "@/components/Legal";
import { rich } from "@/components/PublicChrome";
import { BRAND } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Terms of Service") };
}

export default async function Terms() {
  const t = await getT();
  const brand = BRAND.name;
  return (
    <LegalPage title={t("Terms of Service")}>
      <p>{t("These terms apply to your use of {brand}, operated by {operator}. By creating a workspace you agree to them on behalf of your agency.", { brand, operator: OPERATOR })}</p>
      <h2>{t("The service")}</h2>
      <p>
        {t("{brand} reads advertising performance data from platforms you connect and shows it in reports to you and to people you invite. It is currently offered free as a beta; features may change and the service is provided “as is”, without guarantees of availability or accuracy.", { brand })}
      </p>
      <h2>{t("Your responsibilities")}</h2>
      <ul>
        <li>{t("You must be authorised to access every ad account you connect, and to share its data with the client logins you create.")}</li>
        <li>{t("You are responsible for the people you give logins to and for keeping passwords safe.")}</li>
        <li>{t("You must follow the terms of each advertising platform you connect.")}</li>
        <li>{t("Don’t misuse the service — no attempts to access other workspaces, overload the system, or reverse-engineer it.")}</li>
      </ul>
      <h2>{t("Your data")}</h2>
      <p>
        {rich(t("You own your data. We process it only to run the service, as described in the {link}. You can delete your workspace at any time."), {
          link: <Link href="/privacy">{t("Privacy Policy")}</Link>,
        })}
      </p>
      <h2>{t("Numbers and currency conversion")}</h2>
      <p>
        {t("Figures come from the platforms’ reporting APIs and may differ slightly from their own interfaces because of attribution settings, timezones and later revisions. Currency conversion uses published daily rates and is for reporting only.")}
      </p>
      <h2>{t("Liability")}</h2>
      <p>{t("To the extent the law allows, we are not liable for indirect or consequential losses, or for decisions made based on the reports.")}</p>
      <h2>{t("Ending")}</h2>
      <p>{t("You can stop using the service and delete your workspace at any time. We may suspend workspaces that break these terms.")}</p>
      <h2>{t("Contact")}</h2>
      <p>{rich(t("Questions: {contact}."), { contact: <Contact /> })}</p>
    </LegalPage>
  );
}
