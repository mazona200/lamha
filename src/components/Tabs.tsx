"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { dirOf } from "@/lib/i18n";
import { useLang, useT } from "@/lib/i18n/client";

// Segmented tabs over server-rendered panels; the active tab is kept in the
// URL hash so reloads and links land on the same tab.
export function Tabs({ tabs }: { tabs: { id: string; label: string; count?: number; content: React.ReactNode }[] }) {
  const rtl = dirOf(useLang()) === "rtl";
  const [active, setActive] = useState(tabs[0]?.id);
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (tabs.some((t) => t.id === h)) setActive(h);
  }, [tabs]);
  const select = (id: string) => {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    // Arrow keys follow the reading direction (right goes back in Arabic).
    const d = (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) * (rtl ? -1 : 1);
    if (!d) return;
    e.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length];
    select(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="tabs" role="tablist" style={{ justifySelf: "start" }}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={active === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={active === t.id ? 0 : -1}
            onClick={() => select(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
            {t.count != null && <span className="count">{t.count}</span>}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={active !== t.id}>
          {t.content}
        </div>
      ))}
    </div>
  );
}

// Lets content inside a Modal close it (e.g. after a successful save).
const ModalContext = createContext<{ close: () => void } | null>(null);
export const useModal = () => useContext(ModalContext);

// Wrap a form action so the surrounding Modal closes as soon as it succeeds.
// Done inside the action (not in an effect) because a successful save
// revalidates the page, which can remount the form before an effect runs.
export function useClosingAction<R extends { ok: boolean }>(action: (prev: R | null, fd: FormData) => Promise<R>) {
  const modal = useModal();
  return useCallback(
    async (prev: R | null, fd: FormData): Promise<R> => {
      const result = await action(prev, fd);
      if (result?.ok) modal?.close();
      return result;
    },
    [action, modal],
  );
}

export function Modal({ trigger, title, subtitle, children, wide = false }: { trigger: React.ReactNode; title: string; subtitle?: string; children: React.ReactNode; wide?: boolean }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const downOutside = useRef(false);
  const close = useCallback(() => ref.current?.close(), []);
  const ctx = useMemo(() => ({ close }), [close]);
  // Only a press that starts AND ends on the backdrop closes the dialog —
  // not the scrollbar, the padding, or a drag that leaves the panel.
  const outside = (e: React.PointerEvent | React.MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    return !!r && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  };
  return (
    <ModalContext.Provider value={ctx}>
      <span onClick={() => ref.current?.showModal()}>{trigger}</span>
      <dialog
        ref={ref}
        className={`modal${wide ? " wide" : ""}`}
        aria-label={title}
        onPointerDown={(e) => (downOutside.current = e.target === ref.current && outside(e))}
        onClick={(e) => {
          if (downOutside.current && e.target === ref.current && outside(e)) close();
          downOutside.current = false;
        }}
      >
        <div className="modal-head">
          <div>
            <h2 style={{ fontSize: 18 }}>{title}</h2>
            {subtitle && <p className="small muted" style={{ marginTop: 4 }}>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label={t("Close")} onClick={close}>
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </dialog>
    </ModalContext.Provider>
  );
}
