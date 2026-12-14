"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  IconChart,
  IconCheckBadge,
  IconCoins,
  IconEdit,
  IconFile,
  IconHome,
  IconImage,
  IconLayers,
  IconList,
  IconReceipt,
  IconLogout,
  IconMenu,
  IconPlug,
  IconRefresh,
  IconScooter,
  IconSettings,
  IconSliders,
  IconStore,
  IconTarget,
  IconUpload,
  IconUserCircle,
  IconUsers,
} from "./icons";
import { BrandMark } from "./BrandMark";
import { InstallApp } from "./InstallApp";
import { useLang, useT } from "@/lib/i18n/client";

type Link_ = { href: string; label: string; icon: keyof typeof ICONS; badge?: React.ReactNode };
const ICONS = {
  home: IconHome, list: IconList, receipt: IconReceipt, chart: IconChart, layers: IconLayers, plug: IconPlug, edit: IconEdit,
  refresh: IconRefresh, users: IconUsers, settings: IconSettings, image: IconImage, sliders: IconSliders, coins: IconCoins,
  store: IconStore, file: IconFile, check: IconCheckBadge, scooter: IconScooter, upload: IconUpload, target: IconTarget, user: IconUserCircle,
};

export type NavGroup = { label?: string; links: Link_[] };

export function AppShell({
  brand,
  workspace,
  logo,
  theme = "",
  user,
  accountHref = "/app/account",
  groups,
  logout,
  switchLang,
  children,
}: {
  brand: string;
  workspace: string;
  // Agency logo (white-label). When set it replaces the product mark.
  logo?: string | null;
  // "theme-dark" | "theme-light" | "" (follow the device)
  theme?: string;
  user: { name: string; email: string };
  // The person's own settings page, opened from the user box at the bottom.
  accountHref?: string;
  groups: NavGroup[];
  logout: () => Promise<void>;
  // Flip between English and Arabic for this person.
  switchLang?: (fd: FormData) => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [path]);

  const matches = (href: string) => (href === "/app" ? path === "/app" : path === href || path.startsWith(`${href}/`));
  // Only the most specific match is current (a client page vs its /details).
  const current = groups.flatMap((g) => g.links.map((l) => l.href)).filter(matches).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === current;
  const initials = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className={`shell backdrop ${theme}`} data-nav={open ? "open" : "closed"}>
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
          <div className="workspace" title={workspace}>
            <span className="subtle">{t("Workspace")}</span> <span className="name">{workspace}</span>
          </div>
        )}
        {groups.map((g, i) => (
          <div key={i} className="nav-group">
            {g.label && <div className="label">{g.label}</div>}
            {g.links.map((l) => {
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
        <InstallApp />
        {logo && <div className="powered">{t("Powered by {brand}", { brand })}</div>}
        <div className="user-box">
          <Link href={accountHref} className="who-link" aria-current={path === accountHref ? "page" : undefined} title={t("Your account")}>
            <span className="avatar" aria-hidden>{initials}</span>
            <span className="who">
              <span className="who-name">{user.name}</span>
              <span className="who-email">{user.email}</span>
            </span>
          </Link>
          {switchLang && (
            <form action={switchLang}>
              <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
              <button type="submit" className="icon-btn lang-btn" lang={lang === "ar" ? "en" : "ar"} title={lang === "ar" ? "English" : "العربية"} aria-label={lang === "ar" ? "English" : "العربية"}>
                {lang === "ar" ? "En" : "ع"}
              </button>
            </form>
          )}
          <form action={logout}>
            <button className="icon-btn" type="submit" title={t("Sign out")} aria-label={t("Sign out")}>
              <IconLogout />
            </button>
          </form>
        </div>
      </aside>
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
        </div>
        {children}
      </div>
    </div>
  );
}
