"use client";

import { useEffect, useRef, useState } from "react";

// Segmented tabs over server-rendered panels; the active tab is kept in the
// URL hash so reloads and links land on the same tab.
export function Tabs({ tabs }: { tabs: { id: string; label: string; count?: number; content: React.ReactNode }[] }) {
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
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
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

export function Modal({ trigger, title, subtitle, children, wide = false }: { trigger: React.ReactNode; title: string; subtitle?: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <span onClick={() => ref.current?.showModal()}>{trigger}</span>
      <dialog ref={ref} className={`modal${wide ? " wide" : ""}`} aria-label={title} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="modal-head">
          <div>
            <h2 style={{ fontSize: 18 }}>{title}</h2>
            {subtitle && <p className="small muted" style={{ marginTop: 4 }}>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}>
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </dialog>
    </>
  );
}
