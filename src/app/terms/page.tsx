import Link from "next/link";
import { Contact, LegalPage, OPERATOR } from "@/components/Legal";
import { BRAND } from "@/lib/config";

export const metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms apply to your use of {BRAND.name}, operated by {OPERATOR}. By creating a workspace you agree to them on behalf of your agency.</p>
      <h2>The service</h2>
      <p>
        {BRAND.name} reads advertising performance data from platforms you connect and shows it in reports to you and to people you invite. It is currently offered free
        as a beta; features may change and the service is provided “as is”, without guarantees of availability or accuracy.
      </p>
      <h2>Your responsibilities</h2>
      <ul>
        <li>You must be authorised to access every ad account you connect, and to share its data with the client logins you create.</li>
        <li>You are responsible for the people you give logins to and for keeping passwords safe.</li>
        <li>You must follow the terms of each advertising platform you connect.</li>
        <li>Don’t misuse the service — no attempts to access other workspaces, overload the system, or reverse-engineer it.</li>
      </ul>
      <h2>Your data</h2>
      <p>
        You own your data. We process it only to run the service, as described in the <Link href="/privacy">Privacy Policy</Link>. You can delete your workspace at any time.
      </p>
      <h2>Numbers and currency conversion</h2>
      <p>
        Figures come from the platforms’ reporting APIs and may differ slightly from their own interfaces because of attribution settings, timezones and later revisions.
        Currency conversion uses published daily rates and is for reporting only.
      </p>
      <h2>Liability</h2>
      <p>To the extent the law allows, we are not liable for indirect or consequential losses, or for decisions made based on the reports.</p>
      <h2>Ending</h2>
      <p>You can stop using the service and delete your workspace at any time. We may suspend workspaces that break these terms.</p>
      <h2>Contact</h2>
      <p>Questions: <Contact />.</p>
    </LegalPage>
  );
}
