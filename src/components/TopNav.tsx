"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconChevron, IconLogout } from "./icons";
import { BrandMark } from "./BrandMark";
import { useLang, useT } from "@/lib/i18n/client";
import type { NavGroup } from "./AppShell";

// Desktop top bar: plain links for unlabelled groups, a dropdown per labelled
// group, and the account group under the avatar. Phones keep the sidebar.
export function TopNav({
  brand,
  workspace,
  logo,
  user,
  initials,
  groups,
  isActive,
  path,
  logout,
  switchLang,
  lookSwitch,
}: {
  brand: string;
  workspace: string;
  logo?: string | null;
  user: { name: string; email: string };
  initials: string;
  groups: NavGroup[];
  isActive: (href: string) => boolean;
  path: string;
  logout: () => Promise<void>;
  switchLang?: (fd: FormData) => Promise<void>;
  lookSwitch?: React.ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // A white pill that slides to the current page, like a toggle switch.
  const links = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number; ready: boolean } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const box = links.current;
      const el = box?.querySelector<HTMLElement>(':scope > [aria-current="page"], :scope > .topnav-menu > [data-active]');
      if (!box || !el) return setPill(null);
      const b = box.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setPill((p) => ({ x: r.left - b.left, w: r.width, ready: p != null }));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [path, lang]);

  const account = groups.find((g) => g.account);
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id));

  return (
    <header className="topnav" ref={ref} aria-label={t("Main navigation")}>
      <Link href="/app" className="topnav-brand" aria-label={t("{name} home", { name: workspace })}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="brand-logo on-light" src={logo} alt={workspace} />
        ) : (
          <>
            <BrandMark size={26} />
            <span className="brand-name">{brand}</span>
          </>
        )}
      </Link>

      <nav className="topnav-links" ref={links}>
        {pill && <span className="topnav-pill" data-ready={pill.ready || undefined} style={{ width: pill.w, transform: `translateX(${pill.x}px)` }} aria-hidden />}
        {groups.filter((g) => !g.account).map((g, i) => {
          if (!g.label) {
            return g.links.map((l) => (
              <Link key={l.href} href={l.href} className="topnav-link" aria-current={isActive(l.href) ? "page" : undefined}>
                {l.label}
                {l.badge && <span className="badge">{l.badge}</span>}
              </Link>
            ));
          }
          const id = `g${i}`;
          const active = g.links.some((l) => isActive(l.href));
          const badge = g.links.find((l) => l.badge)?.badge;
          return (
            <div key={id} className="topnav-menu" data-open={open === id || undefined}>
              <button
                type="button"
                className="topnav-link"
                aria-expanded={open === id}
                aria-haspopup="true"
                data-active={active || undefined}
                onClick={() => toggle(id)}
              >
                {g.label}
                {badge && <span className="badge">{badge}</span>}
                <IconChevron className="chev" />
              </button>
              {open === id && (
                <div className="topnav-panel" role="menu">
                  {g.links.map((l) => (
                    <Link key={l.href} href={l.href} role="menuitem" className="topnav-item" aria-current={isActive(l.href) ? "page" : undefined}>
                      <span>{l.label}</span>
                      {l.badge && <span className="badge">{l.badge}</span>}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="topnav-end">
        {lookSwitch}
        {switchLang && (
          <form action={switchLang}>
            <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
            <button type="submit" className="topnav-link" lang={lang === "ar" ? "en" : "ar"} title={t("Language")}>
              {lang === "ar" ? "English" : "العربية"}
            </button>
          </form>
        )}
        <div className="topnav-menu" data-open={open === "me" || undefined}>
          <button type="button" className="topnav-avatar" aria-expanded={open === "me"} aria-haspopup="true" aria-label={user.name} onClick={() => toggle("me")}>
            <span className="avatar" aria-hidden>{initials}</span>
          </button>
          {open === "me" && (
            <div className="topnav-panel end" role="menu">
              <div className="topnav-who">
                <div style={{ fontWeight: 600 }}>{user.name}</div>
                <div className="small subtle">{user.email}</div>
                {!logo && <div className="small subtle">{workspace}</div>}
              </div>
              {account?.links.map((l) => (
                <Link key={l.href} href={l.href} role="menuitem" className="topnav-item" aria-current={isActive(l.href) ? "page" : undefined}>
                  <span>{l.label}</span>
                </Link>
              ))}
              <form action={logout}>
                <button type="submit" role="menuitem" className="topnav-item danger">
                  <span>{t("Sign out")}</span>
                  <IconLogout />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
