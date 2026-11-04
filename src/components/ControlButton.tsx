"use client";

import { useActionState, useEffect, useRef } from "react";
import { setStatusAction } from "@/app/app/control-actions";
import { useT } from "@/lib/i18n/client";

// Pause or resume one campaign or ad. Always asks first, saying exactly what
// will happen; the answer (including a refusal from the platform) stays on screen.
export function ControlButton({
  accountId,
  kind,
  targetId,
  name,
  context,
  to,
  compact = false,
}: {
  accountId: string;
  kind: "campaign" | "ad";
  targetId: string;
  name: string;
  context?: string;
  to: "paused" | "active";
  compact?: boolean;
}) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(setStatusAction, null);
  const pause = to === "paused";
  const verb = pause ? (kind === "ad" ? t("Pause ad") : t("Pause campaign")) : kind === "ad" ? t("Resume ad") : t("Resume campaign");
  useEffect(() => {
    if (state?.ok) dialog.current?.close();
  }, [state]);

  return (
    <>
      <button type="button" className={`btn ${pause ? "secondary" : ""} sm ctl-btn`} onClick={() => dialog.current?.showModal()}>
        {pause ? "⏸" : "▶"} {compact ? (pause ? t("Pause") : t("Resume")) : verb}
      </button>
      <dialog ref={dialog} className="modal ctl-dialog" aria-label={verb}>
        <form action={action} className="stack modal-body" style={{ gap: 14 }}>
          <input type="hidden" name="accountId" value={accountId} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="targetId" value={targetId} />
          <input type="hidden" name="to" value={to} />
          <h2>{verb}?</h2>
          <div className="ctl-target">
            <b>{name}</b>
            {context && <span className="small muted">{context}</span>}
          </div>
          <p className="small muted">
            {pause
              ? t("It stops delivering in the ad platform right away. You can resume it here at any time. The change is logged under your name.")
              : t("It starts delivering again in the ad platform and spending its budget. The change is logged under your name.")}
          </p>
          {state && !state.ok && <div className="notice err" role="alert" style={{ display: "block" }}>{state.message}</div>}
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn secondary" onClick={() => dialog.current?.close()} disabled={pending}>{t("Cancel")}</button>
            <button type="submit" className={`btn ${pause ? "danger" : ""}`} disabled={pending} aria-busy={pending}>{pending ? t("Working…") : verb}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
