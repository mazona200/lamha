import { resetClientLayout, resetPersonalLayout, saveClientLayout, saveLayout, savePersonalDesign, savePersonalLayout } from "@/app/app/actions";
import type { DesignStyle, Theme } from "@/lib/branding";
import { getT } from "@/lib/i18n/server";
import { resolveView, sanitizeLayout, type View } from "@/lib/layout";
import type { Session } from "@/lib/session";
import { CustomizePanel } from "./CustomizePanel";
import { PersonalDesign } from "./PersonalDesign";
import { IconSettings } from "./icons";
import { Modal } from "./Tabs";

// "Customize" for any signed-in person. Owners/admins also get the workspace
// default tab, and — on a client page — that client's default tab.
export async function CustomizeButton({
  session,
  view,
  workspaceLayout,
  client,
  design,
}: {
  session: Session;
  view: View;
  workspaceLayout: unknown;
  client?: { id: number; name: string; layout: unknown };
  // Agency design + this person's own, for the "My design" tab.
  design: {
    agencyTheme: Theme;
    agencyColor: string | null;
    agencyStyle: Partial<DesignStyle> | null;
    logo: string | null;
    workspace: string;
    mine: { theme: Theme | null; color: string | null; style?: Partial<DesignStyle> } | null;
  };
}) {
  const t = await getT();
  const admin = session.role !== "client";
  // What a client login would see for this client (ignoring personal views).
  const clientView = client ? resolveView(workspaceLayout, null, "client", client.layout) : null;
  return (
    <Modal
      wide
      trigger={
        <button type="button" className="btn secondary">
          <IconSettings />
          {t("Customize")}{view.personal ? <span className="badge accent plain" style={{ marginInlineStart: 4 }}>{t("Mine")}</span> : null}
        </button>
      }
      title={t("Customize your dashboard")}
      subtitle={admin ? t("Arrange your own view, or set the defaults your team and clients see.") : t("Arrange the dashboard the way you like it.")}
    >
      <CustomizePanel
        // Remount with fresh state whenever the saved layouts change (save/reset).
        key={JSON.stringify([view.draft, view.personal, clientView?.draft, client?.layout ?? null, workspaceLayout ?? null, design.mine])}
        draft={view.draft}
        allowed={view.allowed}
        personal={view.personal}
        isClient={!admin}
        workspace={admin ? sanitizeLayout(workspaceLayout) : undefined}
        client={
          admin && client && clientView
            ? { id: client.id, name: client.name, draft: clientView.draft, allowed: clientView.allowed, custom: Boolean(client.layout) }
            : undefined
        }
        savePersonal={savePersonalLayout}
        resetPersonal={resetPersonalLayout}
        saveWorkspace={admin ? saveLayout : undefined}
        saveClient={admin ? saveClientLayout : undefined}
        resetClient={admin ? resetClientLayout : undefined}
        designTab={
          <PersonalDesign
            initial={design.mine ?? { theme: null, color: null }}
            agency={{ theme: design.agencyTheme, color: design.agencyColor, style: design.agencyStyle }}
            workspace={design.workspace}
            logo={design.logo}
            action={savePersonalDesign}
          />
        }
      />
    </Modal>
  );
}
