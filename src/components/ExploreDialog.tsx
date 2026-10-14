"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/lib/i18n/client";

export function ExploreDialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useT();
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  return (
    // aria-label rather than aria-labelledby + useId: the dialog sits in server-rendered
    // trees whose ids differ between server and browser, which caused hydration warnings.
    <dialog ref={ref} className="explore-dialog" aria-label={title}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}>
      <div className="explore-dialog-head">
        <h2>{title}</h2>
        <button type="button" className="btn secondary sm" onClick={onClose} autoFocus>{t("Close")}</button>
      </div>
      {open && <div className="explore-dialog-body">{children}</div>}
    </dialog>
  );
}
