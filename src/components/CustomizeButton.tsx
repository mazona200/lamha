import { resetPersonalLayout, saveLayout, savePersonalLayout } from "@/app/app/actions";
import { sanitizeLayout, type View } from "@/lib/layout";
import type { Session } from "@/lib/session";
import { CustomizePanel } from "./CustomizePanel";
import { IconSettings } from "./icons";
import { Modal } from "./Tabs";

// "Customize" for any signed-in person. Owners/admins also get the workspace-default tab.
export function CustomizeButton({ session, view, workspaceLayout }: { session: Session; view: View; workspaceLayout: unknown }) {
  const admin = session.role !== "client";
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
      subtitle={admin ? "Arrange your own view, or set the default for the whole workspace." : "Arrange the dashboard the way you like it."}
    >
      <CustomizePanel
        draft={view.draft}
        allowed={view.allowed}
        personal={view.personal}
        isClient={!admin}
        workspace={admin ? sanitizeLayout(workspaceLayout) : undefined}
        savePersonal={savePersonalLayout}
        resetPersonal={resetPersonalLayout}
        saveWorkspace={admin ? saveLayout : undefined}
      />
    </Modal>
  );
}
