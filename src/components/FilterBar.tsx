"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Source } from "@/lib/db/schema";
import { SOURCE_LABEL, SOURCE_ORDER, SourceIcon } from "@/lib/sources";
import { IconCalendar, IconChevron, IconUsers } from "./icons";
import { useT } from "@/lib/i18n/client";

function Popover({ button, children, align = "left" }: { button: (open: boolean) => React.ReactNode; children: (close: () => void) => React.ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  // Nudge the panel back on screen near the right edge. The width is read before opening:
  // an overflowing panel would itself widen the viewport on phones.
  const panel = useRef<HTMLDivElement>(null);
  const viewW = useRef(0);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const r = el.getBoundingClientRect();
    const over = r.right - ((viewW.current || document.documentElement.clientWidth) - 12);
    if (over > 0) Object.assign(el.style, { left: `${el.offsetLeft - Math.min(over, r.left - 12)}px`, right: "auto" });
  }, [open]);
  return (
    <div className="pop" ref={ref}>
      <div
        onClick={() => {
          viewW.current = document.documentElement.clientWidth;
          setOpen((o) => !o);
        }}
      >
        {button(open)}
      </div>
      {open && <div ref={panel} className={`pop-panel ${align}`}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function FilterBar({
  range,
  presets,
  clients,
  sources,
  showClients = true,
}: {
  range: { key: string; label: string; from: string; to: string };
  presets: { key: string; label: string }[];
  clients: { id: number; name: string }[];
  sources: Source[];
  showClients?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [q, setQ] = useState("");
  useEffect(() => {
    setFrom(range.from);
    setTo(range.to);
  }, [range.from, range.to]);

  const selClients = useMemo(() => new Set((sp.get("client") ?? "").split(",").filter(Boolean).map(Number)), [sp]);
  const selSources = useMemo(() => new Set((sp.get("source") ?? "").split(",").filter(Boolean)), [sp]);

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    start(() => router.push(`${path}?${next}`, { scroll: false }));
  };

  const toggleClient = (id: number) => {
    const s = new Set(selClients);
    s.has(id) ? s.delete(id) : s.add(id);
    go({ client: [...s].join(",") || null });
  };
  const toggleSource = (src: Source) => {
    const s = new Set(selSources);
    s.has(src) ? s.delete(src) : s.add(src);
    go({ source: [...s].join(",") || null });
  };

  const clientLabel =
    selClients.size === 0 ? t("All clients") : selClients.size === 1 ? clients.find((c) => selClients.has(c.id))?.name ?? t("1 client") : t("{n} clients", { n: selClients.size });
  const shown = clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="toolbar" aria-busy={pending} style={{ opacity: pending ? 0.7 : 1, transition: "opacity .15s" }}>
      <Popover
        button={(open) => (
          <button type="button" className="pop-btn" aria-expanded={open} aria-haspopup="dialog">
            <IconCalendar />
            {t(range.label)}
            <IconChevron />
          </button>
        )}
      >
        {(close) => (
          <div role="dialog" aria-label={t("Date range")}>
            {presets.map((p) => (
              <button
                key={p.key}
                type="button"
                className="pop-item"
                onClick={() => {
                  go({ range: p.key, from: null, to: null });
                  close();
                }}
              >
                <span className="check">{range.key === p.key ? "✓" : ""}</span>
                {t(p.label)}
              </button>
            ))}
            <div className="pop-sep" />
            <form
              className="pop-foot"
              onSubmit={(e) => {
                e.preventDefault();
                if (from && to && from <= to) {
                  go({ range: "custom", from, to });
                  close();
                }
              }}
            >
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={t("From")} style={{ flex: 1 }} />
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t("To")} style={{ flex: 1 }} />
              <button className="btn sm" type="submit" style={{ width: "100%" }}>{t("Apply custom range")}</button>
            </form>
          </div>
        )}
      </Popover>

      {showClients && clients.length > 0 && (
        <Popover
          button={(open) => (
            <button type="button" className="pop-btn" aria-expanded={open} aria-haspopup="dialog">
              <IconUsers />
              {clientLabel}
              {selClients.size > 1 && <span className="count">{selClients.size}</span>}
              <IconChevron />
            </button>
          )}
        >
          {() => (
            <div role="dialog" aria-label={t("Clients")}>
              <input type="search" placeholder={t("Search clients")} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
              <div className="pop-scroll">
                {shown.map((c) => (
                  <button key={c.id} type="button" className="pop-item" role="menuitemcheckbox" aria-checked={selClients.has(c.id)} onClick={() => toggleClient(c.id)}>
                    <span className="check">{selClients.has(c.id) ? "✓" : ""}</span>
                    {c.name}
                  </button>
                ))}
                {!shown.length && <div className="pop-item subtle">{t("No clients match")}</div>}
              </div>
              {selClients.size > 0 && (
                <>
                  <div className="pop-sep" />
                  <button type="button" className="pop-item" onClick={() => go({ client: null })}>
                    <span className="check" />
                    {t("Clear selection")}
                  </button>
                </>
              )}
            </div>
          )}
        </Popover>
      )}

      {sources.length > 1 && (
        <div className="chipset" role="group" aria-label={t("Sources")}>
          {SOURCE_ORDER.filter((s) => sources.includes(s)).map((s) => (
            <button key={s} type="button" className="chip-toggle" aria-pressed={selSources.has(s)} onClick={() => toggleSource(s)}>
              <SourceIcon s={s} />
              {t(SOURCE_LABEL[s])}
            </button>
          ))}
        </div>
      )}

      {(selClients.size > 0 || selSources.size > 0) && (
        <button type="button" className="btn ghost sm" onClick={() => go({ client: null, source: null })}>
          {t("Reset filters")}
        </button>
      )}
    </div>
  );
}
