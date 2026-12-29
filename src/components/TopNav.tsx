"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./BrandMark";
import { ICONS, IconBell, IconChevron, IconLogout, IconSearch, IconSpark } from "./icons";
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

// Desktop: green icon pills down the side. Unlabelled links sit in the bar,
// each labelled group opens beside it, account links live in the lower pill.
export function Rail({ workspace, logo, groups, isActive, path, logout }: Chrome) {
  const t = useT();
  const { open, ref, toggle } = useMenu(path);
  const main = groups.filter((g) => !g.account);
  const account = groups.find((g) => g.account);
  return (
    <aside className="rail" ref={ref} aria-label={t("Main navigation")}>
      <Link href="/app" className="rail-logo" aria-label={t("{name} home", { name: workspace })}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="" /> : <BrandMark size={30} />}
      </Link>
      <nav className="rail-pill">
        {main.map((g, i) => {
          if (!g.label) return g.links.map((l) => <RailLink key={l.href} {...l} active={isActive(l.href)} />);
          const id = `g${i}`;
          const Icon = ICONS[g.icon ?? "layers"];
          return (
            <div key={id} className="rail-menu">
              <button type="button" className="rail-item" data-tip={open ? undefined : g.label} aria-label={g.label} aria-expanded={open === id} aria-haspopup="true" data-active={g.links.some((l) => isActive(l.href)) || undefined} onClick={() => toggle(id)}>
                <Icon />
                {g.links.some((l) => l.badge) && <em />}
              </button>
              {open === id && (
                <div className="rail-panel" role="menu" aria-label={g.label}>
                  <strong>{g.label}</strong>
                  {g.links.map((l) => {
                    const I = ICONS[l.icon];
                    return <Link key={l.href} href={l.href} role="menuitem" aria-current={isActive(l.href) ? "page" : undefined}><I />{l.label}{l.badge && <span className="badge">{l.badge}</span>}</Link>;
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="rail-pill">
        {account?.links.map((l) => <RailLink key={l.href} {...l} active={isActive(l.href)} />)}
        <form action={logout}><button type="submit" className="rail-item" data-tip={t("Sign out")} aria-label={t("Sign out")}><IconLogout /></button></form>
      </div>
    </aside>
  );
}

function RailLink({ href, label, icon, badge, active }: NavGroup["links"][number] & { active: boolean }) {
  const Icon = ICONS[icon];
  return <Link href={href} className="rail-item" data-tip={label} aria-label={label} aria-current={active ? "page" : undefined}><Icon />{badge && <em />}</Link>;
}

// Desktop header: where you are, search, and you.
export function TopNav({ workspace, user, initials, groups, isActive, path, logout, places, home, switchLang, lookSwitch }: Chrome & {
  places: { name: string; href: string }[];
  home: string;
  switchLang?: (fd: FormData) => Promise<void>;
  lookSwitch?: React.ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const { open, ref, toggle } = useMenu(path);
  const links = groups.flatMap((g) => g.links);
  const here = links.find((l) => isActive(l.href));
  const place = places.find((p) => path === p.href || path.startsWith(`${p.href}/`));
  const Icon = ICONS[here?.icon ?? "home"];
  const account = groups.find((g) => g.account);
  return (
    <header className="bar-top" ref={ref}>
      <div className="here">
        <Link href={here?.href ?? home} aria-label={here?.label ?? t("Home")}><Icon /></Link>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 7 5 5-5 5M13 7l5 5-5 5" /></svg>
        <span>{place?.name ?? here?.label ?? t("Home")}</span>
      </div>
      <Search places={places} links={links} />
      <button type="button" className="round" onClick={() => window.dispatchEvent(new Event("open-analyst"))} aria-label={t("Ask the AI analyst")} title={t("Ask the AI analyst")}><IconSpark /></button>
      <div className="bar-end">
        {lookSwitch}
        {switchLang && (
          <form action={switchLang}>
            <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
            <button type="submit" className="round" lang={lang === "ar" ? "en" : "ar"} aria-label={lang === "ar" ? "English" : "العربية"} title={lang === "ar" ? "English" : "العربية"}>{lang === "ar" ? "En" : "ع"}</button>
          </form>
        )}
        <Link href="/app/briefing" className="round" aria-label={t("Today’s briefing")} title={t("Today’s briefing")}><IconBell />{links.some((l) => l.badge) && <em />}</Link>
        <div className="me">
          <button type="button" className="me-chip" aria-expanded={open === "me"} aria-haspopup="true" onClick={() => toggle("me")}>
            <span className="face f0" aria-hidden>{initials}</span>
            <span><b>{user.name}</b><small>{workspace}</small></span>
            <IconChevron />
          </button>
          {open === "me" && (
            <div className="rail-panel me-panel" role="menu">
              <small className="subtle">{user.email}</small>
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
