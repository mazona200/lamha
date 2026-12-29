"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  IconChart,
  IconChevron,
  IconEdit,
  IconBrief,
  IconFlow,
  IconHome,
  IconLayers,
  IconList,
  IconReceipt,
  IconLogout,
  IconMenu,
  IconMixer,
  IconPlug,
  IconRefresh,
  IconSettings,
  IconUsers,
} from "./icons";
import { BrandMark } from "./BrandMark";
import { LookSwitch, useLook, type Look } from "./LookSwitch";
import { TopNav } from "./TopNav";
import { useLang, useT } from "@/lib/i18n/client";

type Link_ = { href: string; label: string; icon: keyof typeof ICONS; badge?: React.ReactNode };
const ICONS = { flow: IconFlow, brief: IconBrief, mixer: IconMixer, home: IconHome, list: IconList, receipt: IconReceipt, chart: IconChart, layers: IconLayers, plug: IconPlug, edit: IconEdit, refresh: IconRefresh, users: IconUsers, settings: IconSettings };

// `account`: shown under the avatar in the desktop top bar.
export type NavGroup = { label?: string; account?: boolean; links: Link_[] };

export function AppShell({
  brand,
  workspace,
  logo,
  look: startLook,
  user,
  groups,
  logout,
  switchLang,
  children,
}: {
  brand: string;
  workspace: string;
  // Agency logo (white-label). When set it replaces the product mark.
  logo?: string | null;
  // Dark or light, remembered per browser.
  look: Look;
  user: { name: string; email: string };
  groups: NavGroup[];
  logout: () => Promise<void>;
  // Flip between English and Arabic for this person.
  switchLang?: (fd: FormData) => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const t = useT();
  const lang = useLang();
  const [look, flip] = useLook(startLook);
  const [open, setOpen] = useState(false);
  // The tilt-and-settle intro plays once per browser visit, not on every page.
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("lamha-intro")) return;
      sessionStorage.setItem("lamha-intro", "1");
    } catch {}
    setIntro(true);
    const t = setTimeout(() => setIntro(false), 1600);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [path]);

  const matches = (href: string) => (href === "/app" ? path === "/app" : path === href || path.startsWith(`${href}/`));
  // Only the most specific match is current (a client page vs its /details).
  const current = groups.flatMap((g) => g.links.map((l) => l.href)).filter(matches).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === current;
  // Labelled groups fold open and shut; the one holding the current page starts open.
  const [shut, setShut] = useState<Record<number, boolean>>({});
  const isOpen = (i: number, g: NavGroup) => shut[i] === undefined ? !g.label || g.links.some((l) => isActive(l.href)) : !shut[i];
  const initials = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className={`shell backdrop theme-${look} tpl tpl-flow`} data-nav={open ? "open" : "closed"} data-intro={intro || undefined}>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className="sidebar" aria-label={t("Main navigation")}>
        <Link href="/app" className="brand" aria-label={t("{name} home", { name: workspace })}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="brand-logo on-light" src={logo} alt={workspace} />
          ) : (
            <>
              <BrandMark />
              <span className="brand-name">{brand}</span>
            </>
          )}
        </Link>
        {!logo && (
          <div className="workspace">
            <div className="subtle small">{t("Workspace")}</div>
            <div className="name" title={workspace}>{workspace}</div>
          </div>
        )}
        {groups.map((g, i) => (
          <div key={i} className="nav-group" data-open={isOpen(i, g) || undefined}>
            {g.label && (
              <button type="button" className="label nav-fold" aria-expanded={isOpen(i, g)} onClick={() => setShut((s) => ({ ...s, [i]: isOpen(i, g) }))}>
                <span>{g.label}</span>
                {g.links.some((l) => l.badge) && <span className="badge">{g.links.find((l) => l.badge)?.badge}</span>}
                <IconChevron className="chev" />
              </button>
            )}
            {isOpen(i, g) && g.links.map((l) => {
              const Icon = ICONS[l.icon];
              return (
                <Link key={l.href} href={l.href} className="nav-link" title={l.label} aria-current={isActive(l.href) ? "page" : undefined}>
                  <Icon />
                  <span className="nav-text">{l.label}</span>
                  {l.badge && <span className="badge">{l.badge}</span>}
                </Link>
              );
            })}
          </div>
        ))}
        <div className="spacer" />
        {switchLang && (
          <form action={switchLang} className="lang-switch">
            <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
            <button type="submit" className="nav-link" lang={lang === "ar" ? "en" : "ar"} title={t("Language")}>
              <span aria-hidden className="lang-glyph">{lang === "ar" ? "En" : "ع"}</span>
              <span className="nav-text">{lang === "ar" ? "English" : "العربية"}</span>
            </button>
          </form>
        )}
        {logo && <div className="powered">{t("Powered by {brand}", { brand })}</div>}
        <div className="user-box">
          <span className="avatar" aria-hidden>{initials}</span>
          <div className="who">
            <div className="small" style={{ fontWeight: 600 }}>{user.name}</div>
            <div className="small subtle">{user.email}</div>
          </div>
          <form action={logout}>
            <button className="icon-btn" type="submit" title={t("Sign out")} aria-label={t("Sign out")}>
              <IconLogout />
            </button>
          </form>
        </div>
      </aside>
      <TopNav brand={brand} workspace={workspace} logo={logo} user={user} initials={initials} groups={groups} isActive={isActive} path={path} logout={logout} switchLang={switchLang} lookSwitch={<LookSwitch look={look} flip={flip} />} />
      <div className="content">
        <div className="mobile-bar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label={t("Open menu")}>
            <IconMenu />
          </button>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="brand-logo on-light" src={logo} alt={workspace} style={{ maxHeight: 26 }} />
          ) : (
            <>
              <BrandMark size={24} />
              <strong>{workspace}</strong>
            </>
          )}
          <LookSwitch look={look} flip={flip} />
        </div>
        {children}
      </div>
      {/* Phones: the main places, one thumb away. Everything else is in the menu. */}
      <nav className="dock" aria-label={t("Main navigation")}>
        {groups.filter((g) => !g.label).flatMap((g) => g.links).slice(0, 4).map((l) => {
          const Icon = ICONS[l.icon];
          return (
            <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined}>
              <Icon />
              <span>{l.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
