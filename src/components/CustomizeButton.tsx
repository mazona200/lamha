import { resetClientLayout, resetPersonalLayout, saveClientLayout, saveLayout, savePersonalLayout } from "@/app/app/actions";
import { resolveView, sanitizeLayout, type View } from "@/lib/layout";
import type { Session } from "@/lib/session";
import { CustomizePanel } from "./CustomizePanel";
import { IconSettings } from "./icons";
import { Modal } from "./Tabs";

// "Customize" for any signed-in person. Owners/admins also get the workspace
// default tab, and — on a client page — that client's default tab.
export function CustomizeButton({
  session,
  view,
  workspaceLayout,
  client,
}: {
  session: Session;
  view: View;
  workspaceLayout: unknown;
  client?: { id: number; name: string; layout: unknown };
}) {
  const admin = session.role !== "client";
  // What a client login would see for this client (ignoring personal views).
  const clientView = client ? resolveView(workspaceLayout, null, "client", client.layout) : null;
  return (
    <Modal
      wide
      trigger={
        <button type="button" className="btn secondary">
          <IconSettings />
          Customize{view.personal ? <span className="badge accent plain" style={{ marginLeft: 4 }}>Mine</span> : null}
        </button>
      }
      title="Customize your dashboard"
      subtitle={admin ? "Arrange your own view, or set the defaults your team and clients see." : "Arrange the dashboard the way you like it."}
    >
      <CustomizePanel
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
      />
    </Modal>
  );
}
