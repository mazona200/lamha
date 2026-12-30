"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./BrandMark";
import { ICONS, IconChevron, IconLogout, IconSearch, IconSpark } from "./icons";
import { useLang, useT } from "@/lib/i18n/client";
import type { NavGroup } from "./AppShell";

type Chrome = {
  workspace: string;
  logo?: string | null;
  user: { name: string; email: string };
  initials: string;
  groups: NavGroup[];
  isActive: (href: string) => boolean;
  path: string;
  logout: () => Promise<void>;
};

// One menu open at a time; closes on outside press, Escape and page change.
function useMenu(path: string) {
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, ref, toggle: (id: string) => setOpen((o) => (o === id ? null : id)) };
}

// The bar along the top: the mark, the places as words, search, and you.
// A labelled group opens under its word.
export function TopNav({ workspace, logo, user, initials, groups, isActive, path, logout, places, home, switchLang, lookSwitch }: Chrome & {
  places: { name: string; href: string }[];
  home: string;
  switchLang?: (fd: FormData) => Promise<void>;
  lookSwitch?: React.ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const { open, ref, toggle } = useMenu(path);
  const links = groups.flatMap((g) => g.links);
  const account = groups.find((g) => g.account);
  return (
    <header className="bar-top" ref={ref} data-over={path === "/app" || undefined}>
      <Link href={home} className="s-logo" aria-label={t("{name} home", { name: workspace })}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="" /> : <BrandMark size={28} />}
        <span dir="auto">{workspace}</span>
      </Link>
      <nav className="bar-nav" aria-label={t("Main navigation")}>
        {groups.filter((g) => !g.account).map((g, i) => {
          if (!g.label) return g.links.map((l) => <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined}>{l.label}</Link>);
          const id = `g${i}`;
          return (
            <div key={id} className="me">
              <button type="button" aria-expanded={open === id} aria-haspopup="true" data-active={g.links.some((l) => isActive(l.href)) || undefined} onClick={() => toggle(id)}>{g.label}{g.links.some((l) => l.badge) && <em />}<IconChevron /></button>
              {open === id && (
                <div className="rail-panel" role="menu" aria-label={g.label}>
                  {g.links.map((l) => { const I = ICONS[l.icon]; return <Link key={l.href} href={l.href} role="menuitem" aria-current={isActive(l.href) ? "page" : undefined}><I />{l.label}{l.badge && <span className="badge">{l.badge}</span>}</Link>; })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="bar-end">
        <Search places={places} links={links} />
        <button type="button" className="round" onClick={() => window.dispatchEvent(new Event("open-analyst"))} aria-label={t("Ask the AI analyst")} title={t("Ask the AI analyst")}><IconSpark /></button>
        {lookSwitch}
        {switchLang && (
          <form action={switchLang}>
            <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
            <button type="submit" className="round" lang={lang === "ar" ? "en" : "ar"} aria-label={lang === "ar" ? "English" : "العربية"} title={lang === "ar" ? "English" : "العربية"}>{lang === "ar" ? "En" : "ع"}</button>
          </form>
        )}
        <div className="me">
          <button type="button" className="round me-chip" aria-expanded={open === "me"} aria-haspopup="true" aria-label={user.name} onClick={() => toggle("me")}>{initials}</button>
          {open === "me" && (
            <div className="rail-panel me-panel" role="menu">
              <small className="subtle"><b>{user.name}</b><br />{user.email}</small>
              {account?.links.map((l) => { const I = ICONS[l.icon]; return <Link key={l.href} href={l.href} role="menuitem" aria-current={isActive(l.href) ? "page" : undefined}><I />{l.label}</Link>; })}
              <form action={logout}><button type="submit" role="menuitem"><IconLogout />{t("Sign out")}</button></form>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// Jump to a client or page by name. "/" puts the cursor here.
function Search({ places, links }: { places: { name: string; href: string }[]; links: NavGroup["links"] }) {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const word = q.trim().toLowerCase();
  const known = new Set(places.map((p) => p.href));
  const hits = [...places.map((p) => ({ ...p, kind: t("Client") })), ...links.filter((l) => !known.has(l.href)).map((l) => ({ name: l.label, href: l.href, kind: t("Page") }))]
    .filter((x) => !word || x.name.toLowerCase().includes(word))
    .slice(0, 8);
  const go = (href: string) => { setOn(false); setQ(""); input.current?.blur(); router.push(href); };
  return (
    <div className="seek" role="search">
      <IconSearch />
      <input
        ref={input} type="text" role="combobox" aria-expanded={on} aria-controls="seek-list" aria-activedescendant={on && hits[at] ? `seek-${at}` : undefined} aria-label={t("Find a client or page")}
        placeholder={t("Find a client or page")} autoComplete="off" value={q}
        onFocus={() => { setOn(true); setAt(0); }} onBlur={() => setOn(false)}
        onChange={(e) => { setQ(e.target.value); setAt(0); setOn(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(hits.length - 1, a + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
          else if (e.key === "Enter" && hits[at]) { e.preventDefault(); go(hits[at].href); }
          else if (e.key === "Escape") input.current?.blur();
        }}
      />
      {on && (
        <div className="rail-panel seek-panel" id="seek-list" role="listbox">
          {hits.map((h, i) => <div key={h.href} id={`seek-${i}`} role="option" aria-selected={i === at} onPointerEnter={() => setAt(i)} onPointerDown={(e) => { e.preventDefault(); go(h.href); }}>{h.name}<small>{h.kind}</small></div>)}
          {!hits.length && <p className="muted">{t("Nothing by that name.")}</p>}
        </div>
      )}
    </div>
  );
}
