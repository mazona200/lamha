import Link from "next/link";
import { Contact, LegalPage, OPERATOR } from "@/components/Legal";
import { BRAND } from "@/lib/config";

export const metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        {BRAND.name} is operated by {OPERATOR} (“we”). This policy explains what data we handle when an agency (“you”) uses {BRAND.name} to report on advertising
        performance, and what we do with it.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li><b>Account details</b> — names, email addresses and hashed passwords of the people who log in, and your workspace settings.</li>
        <li><b>Advertising performance data</b> — when you connect Meta, Google Ads, TikTok, Snapchat or Amazon Ads, we read ad account names, currencies, campaign names and daily metrics (spend, impressions, clicks, conversions, conversion value). We do not read ad creative, audiences, customer lists or personal data about the people who saw your ads.</li>
        <li><b>Access tokens</b> — the tokens those platforms issue so we can read the data above. They are encrypted at rest (AES-256-GCM).</li>
        <li><b>Data you enter</b> — manual entries and CSV imports.</li>
      </ul>
      <h2>How we use it</h2>
      <p>
        Only to provide the service: syncing your advertising data, converting currencies, and showing reports to you and to the client logins you create. We do not sell
        data, use it for advertising, or use it to train AI models. We never create, edit or pause campaigns — access is read-only.
      </p>
      <h2>Google user data</h2>
      <p>
        {BRAND.name}’s use and transfer of information received from Google APIs adheres to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including the
        Limited Use requirements. Google Ads data is used only to show you your own reports.
      </p>
      <h2>Who processes it</h2>
      <ul>
        <li>Vercel (application hosting) and Neon (database), which store data on our behalf.</li>
        <li>Meta, Google, TikTok, Snapchat and Amazon, from whom we read data at your request.</li>
        <li>An exchange-rate provider, which receives no personal or advertising data.</li>
      </ul>
      <h2>Retention and deletion</h2>
      <p>
        Data is kept while your workspace exists. Disconnecting a platform deletes its stored token immediately. Deleting your workspace (Settings → Delete workspace)
        permanently deletes all of its data. See <Link href="/data-deletion">Data deletion</Link> for other ways to ask.
      </p>
      <h2>Security</h2>
      <p>Traffic is encrypted in transit (HTTPS), tokens are encrypted at rest, and each agency’s data is isolated from every other agency’s.</p>
      <h2>Your rights</h2>
      <p>You can ask to access, correct, export or delete your data by contacting <Contact />.</p>
      <h2>Changes</h2>
      <p>We’ll update this page and the date above if this policy changes, and tell workspace owners about material changes.</p>
    </LegalPage>
  );
}
