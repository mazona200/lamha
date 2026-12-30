import Link from "next/link";
import { Contact, LegalPage, OPERATOR } from "@/components/Legal";
import { rich } from "@/components/PublicChrome";
import { BRAND } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Privacy Policy") };
}

export default async function Privacy() {
  const t = await getT();
  const brand = BRAND.name;
  return (
    <LegalPage title={t("Privacy Policy")}>
      <p>
        {t("{brand} is operated by {operator} (“we”). This policy explains what data we handle when an agency (“you”) uses {brand} to report on advertising performance, and what we do with it.", { brand, operator: OPERATOR })}
      </p>
      <h2>{t("What we collect")}</h2>
      <ul>
        <li><b>{t("Account details")}</b> — {t("names, email addresses and hashed passwords of the people who log in, and your workspace settings.")}</li>
        <li><b>{t("Advertising performance data")}</b> — {t("when you connect Meta, Google Ads, TikTok, Snapchat or Amazon Ads, we read ad account names, currencies, campaign names and daily metrics (spend, impressions, clicks, conversions, conversion value). For Meta we also read each ad’s name, status, format and preview image. We do not read audiences, customer lists or personal data about the people who saw your ads.")}</li>
        <li><b>{t("Store and delivery orders")}</b> — {t("when you connect an online store or a delivery app, we keep daily totals only: orders, sales, cancellations and refunds. We do not store your customers’ names, contact details or addresses.")}</li>
        <li><b>{t("Access tokens")}</b> — {t("the tokens those platforms issue so we can read the data above. They are encrypted at rest (AES-256-GCM).")}</li>
        <li><b>{t("Data you enter")}</b> — {t("manual entries and CSV imports.")}</li>
        <li><b>{t("AI questions")}</b> — {t("if you use the AI analyst or AI summaries, your question and the figures needed to answer it (such as client and campaign names, results, budgets and notes) are sent through Vercel to an AI model made by Anthropic, only to write the answer.")}</li>
      </ul>
      <h2>{t("How we use it")}</h2>
      <p>
        {t("Only to provide the service: syncing your advertising data, converting currencies, and showing reports to you and to the client logins you create. We do not sell data, use it for advertising, or use it to train AI models. We never create, edit or pause campaigns — access is read-only.")}
      </p>
      <h2>{t("Google user data")}</h2>
      <p>
        {rich(t("{brand}’s use and transfer of information received from Google APIs adheres to the {policy}, including the Limited Use requirements. Google Ads data is used only to show you your own reports.", { brand }), {
          policy: <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">{t("Google API Services User Data Policy")}</a>,
        })}
      </p>
      <h2>{t("Who processes it")}</h2>
      <ul>
        <li>{t("Vercel (application hosting) and Neon (database), which store data on our behalf.")}</li>
        <li>{t("Meta, Google, TikTok, Snapchat and Amazon, from whom we read data at your request.")}</li>
        <li>{t("The stores and delivery apps you connect, from which we read order totals at your request.")}</li>
        <li>{t("Anthropic, whose AI model answers AI questions, only when you use that feature.")}</li>
        <li>{t("An exchange-rate provider, which receives no personal or advertising data.")}</li>
      </ul>
      <h2>{t("Retention and deletion")}</h2>
      <p>
        {rich(t("Data is kept while your workspace exists. Disconnecting a platform deletes its stored token immediately. Deleting your workspace (Settings → Delete workspace) permanently deletes all of its data. See {link} for other ways to ask."), {
          link: <Link href="/data-deletion">{t("Data deletion")}</Link>,
        })}
      </p>
      <h2>{t("Security")}</h2>
      <p>{t("Traffic is encrypted in transit (HTTPS), tokens are encrypted at rest, and each agency’s data is isolated from every other agency’s.")}</p>
      <h2>{t("Your rights")}</h2>
      <p>{rich(t("You can ask to access, correct, export or delete your data by contacting {contact}."), { contact: <Contact /> })}</p>
      <h2>{t("Changes")}</h2>
      <p>{t("We’ll update this page and the date above if this policy changes, and tell workspace owners about material changes.")}</p>
    </LegalPage>
  );
}
