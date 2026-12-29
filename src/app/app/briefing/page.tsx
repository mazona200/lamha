import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { BriefingGate } from "@/components/flow/BriefingGate";
import { getOrg, requireSession } from "@/lib/auth";
import { briefing } from "@/lib/briefing";
import { clients, getDb } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: (await getT())("Briefing") };
}

export default async function BriefingPage() {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const t = await getT();
  const isClient = session.role === "client";
  // A client login only ever gets its own client's briefing.
  const [c] = isClient && session.clientId != null ? await getDb().select().from(clients).where(eq(clients.id, session.clientId)) : [];
  if (isClient && !c) redirect("/login");
  const brief = await briefing({ orgId: org.id, timeZone: org.timezone, currency: org.currency, clientId: c?.id, isClient }, t);
  return (
    <main className="page">
      <h1 className="sr-only">{t("Briefing")}</h1>
      <BriefingGate brief={brief} always home={c ? `/app/clients/${c.slug}` : "/app"} />
    </main>
  );
}
