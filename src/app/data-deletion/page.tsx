import { Contact, LegalPage } from "@/components/Legal";
import { BRAND } from "@/lib/config";

export const metadata = { title: "Data deletion" };

export default function DataDeletion() {
  return (
    <LegalPage title="Data deletion instructions">
      <p>You can remove the data {BRAND.name} holds about you or your ad accounts at any time.</p>
      <h2>Remove one platform’s access</h2>
      <ul>
        <li>In {BRAND.name}, open <b>Connections</b> and click <b>Disconnect</b>. The stored access token is deleted immediately.</li>
        <li>
          You can also revoke access from the platform itself — for Meta, Settings &amp; privacy → Settings → Business integrations (or Business Settings → Integrations); for Google,
          myaccount.google.com → Security → Third-party apps; for TikTok and Snapchat, the connected-apps section of their business centres; for Amazon, amazon.com → Your Account → Login with Amazon (or your regional Amazon site).
        </li>
      </ul>
      <h2>Delete everything</h2>
      <p>
        The workspace owner can open <b>Settings → Delete workspace</b>. This permanently deletes every client, ad account, synced number, manual entry, connection and login in
        that workspace.
      </p>
      <h2>Ask us to delete it</h2>
      <p>
        If you can’t sign in, or you saw your data in someone else’s workspace, email <Contact /> with the email address or ad account ID involved. We confirm and complete
        deletion within 30 days.
      </p>
    </LegalPage>
  );
}
