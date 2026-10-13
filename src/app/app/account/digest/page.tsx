import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { getDb, users } from "@/lib/db";
import { buildDigest } from "@/lib/digest";

export const dynamic = "force-dynamic";
export const metadata = { title: "Morning summary preview" };

// Exactly what this person's morning email would say today.
export default async function DigestPreview() {
  const s = await requireSession();
  const [me] = await getDb().select().from(users).where(eq(users.id, s.userId));
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const d = await buildDigest({ orgId: s.orgId, name: me.name, clientIds: s.role === "client" && s.clientId != null ? [s.clientId] : undefined, origin });
  return (
    <main className="page">
      <div className="page-head">
        <div className="titles">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/account">Your account</Link>
            <span>/</span>
          </nav>
          <h1>Morning summary</h1>
          <p className="muted small">Subject: {d.subject}</p>
        </div>
      </div>
      <iframe title="Email preview" srcDoc={d.html} className="card" style={{ width: "100%", maxWidth: 640, height: 900, border: 0, background: "#f3f4f9" }} sandbox="" />
    </main>
  );
}
