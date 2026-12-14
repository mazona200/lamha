import { createClient } from "@/app/app/actions";
import { IconPlus } from "./icons";
import { Modal } from "./Tabs";
import { getT } from "@/lib/i18n/server";

// "Add client" button + dialog, shared by the Clients and Team pages.
export async function AddClient({ primary = false, label }: { primary?: boolean; label?: string }) {
  const t = await getT();
  return (
    <Modal
      trigger={<button type="button" className={primary ? "btn" : "btn secondary"}><IconPlus />{label ?? t("Add client")}</button>}
      title={t("Add a client")}
      subtitle={t("New ad accounts whose names match are assigned to it automatically.")}
    >
      <form action={createClient} className="stack">
        <label className="field">
          {t("Client name")}
          <input name="name" required autoFocus />
        </label>
        <label className="field">
          <span>{t("Other names in their ad accounts")} <span className="hint">{t("(optional, comma-separated)")}</span></span>
          <input name="keywords" placeholder={t("e.g. brand ksa, brandstore")} />
        </label>
        <div>
          <button className="btn" type="submit">{t("Add client")}</button>
        </div>
      </form>
    </Modal>
  );
}
