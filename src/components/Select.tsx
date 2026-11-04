"use client";

import { Children, isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

// A drop-in for <select> that opens a menu in the app's own look instead of the
// system's popup (which can't be styled). The real <select> stays in the page,
// hidden, as the source of truth: form posts, `required`, `value`/`onChange`,
// `defaultValue` and `disabled` keep working exactly as before.
type Opt = { value: string; text: string; disabled: boolean };

const textOf = (n: React.ReactNode): string =>
  Children.toArray(n)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement(c) ? textOf((c.props as { children?: React.ReactNode }).children) : ""))
    .join("");

function optionsOf(children: React.ReactNode): Opt[] {
  const out: Opt[] = [];
  const walk = (nodes: React.ReactNode) =>
    Children.forEach(nodes, (c) => {
      if (!isValidElement(c)) return;
      const p = c.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
      if (c.type === "option") {
        const text = textOf(p.children);
        out.push({ value: p.value !== undefined ? String(p.value) : text, text, disabled: Boolean(p.disabled) });
      } else if (c.type === "optgroup") walk(p.children);
    });
  walk(children);
  return out;
}

export function Select({ children, className = "", style, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const t = useT();
  const id = useId();
  const native = useRef<HTMLSelectElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const opts = useMemo(() => optionsOf(children), [children]);
  const [own, setOwn] = useState<string>(() => String(rest.value ?? rest.defaultValue ?? opts[0]?.value ?? ""));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const typed = useRef({ text: "", at: 0 });

  const current = rest.value !== undefined ? String(rest.value) : own;
  const shown = opts.find((o) => o.value === current) ?? opts[0];

  // Keep our label in step with the real select (user picks, form reset).
  useEffect(() => {
    const el = native.current;
    if (!el) return;
    const sync = () => setOwn(el.value);
    el.addEventListener("change", sync);
    const form = el.form;
    const reset = () => setTimeout(sync, 0);
    form?.addEventListener("reset", reset);
    return () => {
      el.removeEventListener("change", sync);
      form?.removeEventListener("reset", reset);
    };
  }, []);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);

  const place = useCallback(() => {
    const b = button.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    const vh = window.innerHeight;
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 200 && above > below;
    const rtl = getComputedStyle(b).direction === "rtl";
    setPos({
      minWidth: r.width,
      maxHeight: Math.max(140, Math.min(340, up ? above : below)),
      ...(up ? { bottom: vh - r.top + 6 } : { top: r.bottom + 6 }),
      ...(rtl ? { right: window.innerWidth - r.right } : { left: r.left }),
    });
  }, []);

  // Show in the top layer (above dialogs too), and close on outside press / scroll / resize.
  useEffect(() => {
    const el = list.current;
    if (!open || !el) return;
    place();
    try {
      el.showPopover?.();
    } catch {}
    const idx = Math.max(0, opts.findIndex((o) => o.value === current));
    setActive(idx);
    el.focus({ preventScroll: true });
    const down = (e: PointerEvent) => {
      if (!el.contains(e.target as Node) && !button.current?.contains(e.target as Node)) close();
    };
    const away = (e: Event) => {
      if (!el.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", down, true);
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", away);
      try {
        el.hidePopover?.();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-o${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, id]);

  const choose = (v: string) => {
    const el = native.current;
    if (el && el.value !== v) {
      el.value = v;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    close(true);
  };

  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < opts.length; i += dir) if (!opts[i].disabled) return i;
    return from;
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return void (e.preventDefault(), close(true));
    if (e.key === "Tab") return close();
    if (e.key === "ArrowDown") return void (e.preventDefault(), setActive((a) => step(a, 1)));
    if (e.key === "ArrowUp") return void (e.preventDefault(), setActive((a) => step(a, -1)));
    if (e.key === "Home") return void (e.preventDefault(), setActive(step(-1, 1)));
    if (e.key === "End") return void (e.preventDefault(), setActive(step(opts.length, -1)));
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const o = opts[active];
      if (o && !o.disabled) choose(o.value);
      return;
    }
    // Type to jump: "cl" finds "Clicks".
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = Date.now();
      const s = now - typed.current.at > 600 ? e.key.toLowerCase() : typed.current.text + e.key.toLowerCase();
      typed.current = { text: s, at: now };
      const hit = opts.findIndex((o) => !o.disabled && o.text.toLowerCase().startsWith(s));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <div className={`tsel ${className}`.trim()} style={style}>
      {/* The button comes first so a wrapping <label> belongs to it (clicking the label opens the menu). */}
      <button
        ref={button}
        type="button"
        className="tsel-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={rest["aria-label"]}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="tsel-val">{shown?.text || " "}</span>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden className="tsel-chev">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <select {...rest} ref={native} aria-hidden tabIndex={-1} onFocus={() => button.current?.focus()}>
        {children}
      </select>
      {open && (
        <div ref={list} popover="manual" className="tsel-list" role="listbox" tabIndex={-1} aria-label={rest["aria-label"] ?? t("Options")} aria-activedescendant={`${id}-o${active}`} style={pos} onKeyDown={onListKey}
          // The menu sits inside the field's <label>: a click here must not count as a click on the label (which would reopen it).
          onClick={(e) => e.preventDefault()}>
          {opts.map((o, i) => (
            <div
              key={`${o.value}-${i}`}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={o.value === current}
              aria-disabled={o.disabled || undefined}
              className={`tsel-opt${i === active ? " active" : ""}`}
              onPointerMove={() => !o.disabled && setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => !o.disabled && choose(o.value)}
            >
              <span className="tsel-check">{o.value === current ? "✓" : ""}</span>
              <span>{o.text || " "}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
