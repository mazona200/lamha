"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { brackets, CLIENTS_PER_BRACKET, MAX_CLIENTS, monthlyPrice, PACKAGE_SOURCES, PRICE_PER_PLATFORM_PER_BRACKET_USD, type Package, type PackageSource } from "@/lib/plans";
import { SOURCE_ICON } from "@/lib/sourceIcons";
import { useCountUp } from "./useCountUp";

// Each package source drawn with its platform's mark and series colour.
const LOOK: Record<PackageSource, { icon: { d: string; stroke?: boolean }; color: string }> = {
  meta: { icon: SOURCE_ICON.meta, color: "var(--meta)" },
  google: { icon: SOURCE_ICON.google, color: "var(--google)" },
  tiktok: { icon: SOURCE_ICON.tiktok, color: "var(--tiktok)" },
  snapchat: { icon: SOURCE_ICON.snapchat, color: "var(--snapchat)" },
  amazon: { icon: SOURCE_ICON.amazon, color: "var(--amazon)" },
  delivery: { icon: SOURCE_ICON.talabat, color: "var(--talabat)" },
  // Shopping bag: online stores.
  stores: { icon: { d: "M5 8h14l-1.2 12H6.2L5 8zM9 8V6.5a3 3 0 0 1 6 0V8", stroke: true }, color: "var(--good)" },
};

const TICKS = [5, 10, 25, 50, 100];

function Mark({ k, size = 18 }: { k: PackageSource; size?: number }) {
  const { icon } = LOOK[k];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      {icon.stroke ? <path d={icon.d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /> : <path d={icon.d} fill="currentColor" />}
    </svg>
  );
}

// Pick platforms and number of clients; a receipt beside it prices the choice
// as you go. In a form it submits `platforms` (checkboxes) and `clients`;
// with `cta` it links to sign-up with the choice filled in.
export function PackageBuilder({ initial, cta = false }: { initial: Package; cta?: boolean }) {
  const t = useT();
  const [platforms, setPlatforms] = useState<PackageSource[]>(initial.platforms);
  const [clients, setClients] = useState(initial.clients);
  const pkg = { platforms, clients };
  const price = monthlyPrice(pkg);
  const shown = useCountUp(price ?? 0, 650);
  const over = clients > MAX_CLIENTS;
  const groups = brackets(clients);
  const lineEach = groups * PRICE_PER_PLATFORM_PER_BRACKET_USD;
  const toggle = (k: PackageSource) => setPlatforms((p) => (p.includes(k) ? p.filter((x) => x !== k) : PACKAGE_SOURCES.map((s) => s.key).filter((x) => x === k || p.includes(x))));
  const pct = ((Math.min(clients, MAX_CLIENTS + 1) - 1) / MAX_CLIENTS) * 100;

  return (
    <div className="pkgx">
      <div className="pkgx-choose">
        <div className="pkgx-label">{t("Platforms you run ads on")}</div>
        <div className="pkgx-tiles">
          {PACKAGE_SOURCES.map((s) => {
            const on = platforms.includes(s.key);
            return (
              <label key={s.key} className={`pkgx-tile ${on ? "on" : ""}`} style={{ ["--c" as string]: LOOK[s.key].color }}>
                <input className="pkgx-input" type="checkbox" name="platforms" value={s.key} checked={on} onChange={() => toggle(s.key)} />
                <span className="pkgx-icon"><Mark k={s.key} /></span>
                <span className="pkgx-text">
                  <b>{t(s.label)}</b>
                  <small>{t(s.detail)}</small>
                </span>
                <span className="pkgx-check" aria-hidden>✓</span>
              </label>
            );
          })}
        </div>

        <div className="pkgx-slider" dir="ltr" style={{ ["--p" as string]: `${pct}%` }}>
          <div className="pkgx-label between">
            <span>{t("Clients you manage")}</span>
          </div>
          <div className="pkgx-track">
            <span className="pkgx-bubble" key={over ? "over" : clients}>{over ? `${MAX_CLIENTS}+` : clients}</span>
            <input type="range" min={1} max={MAX_CLIENTS + 1} step={1} value={clients} onChange={(e) => setClients(Number(e.target.value))} aria-label={t("Clients you manage")} aria-valuetext={over ? `${MAX_CLIENTS}+` : String(clients)} />
          </div>
          <div className="pkgx-ticks">
            {TICKS.map((n) => (
              <button key={n} type="button" className={`pkgx-tick ${clients === n ? "on" : ""}`} onClick={() => setClients(n)}>{n}</button>
            ))}
            <button type="button" className={`pkgx-tick ${over ? "on" : ""}`} onClick={() => setClients(MAX_CLIENTS + 1)}>{MAX_CLIENTS}+</button>
          </div>
          <input type="hidden" name="clients" value={clients} />
        </div>
      </div>

      <div className="pkgx-receipt" aria-live="polite">
        <div className="rc-head">
          <span>{t("Your package")}</span>
          <span className="rc-mono" dir="ltr">#LAMHA</span>
        </div>
        <ul className="rc-lines">
          {platforms.length === 0 && <li className="rc-empty">{t("Pick at least one platform.")}</li>}
          {platforms.map((k) => (
            <li key={k} className="rc-line" style={{ ["--c" as string]: LOOK[k].color }}>
              <span className="rc-ic"><Mark k={k} size={14} /></span>
              <span className="rc-name">{t(PACKAGE_SOURCES.find((s) => s.key === k)!.label)}</span>
              <span className="rc-amt">{over ? "—" : `$${lineEach}`}</span>
            </li>
          ))}
        </ul>
        <div className="rc-perf" aria-hidden />
        <div className="rc-row small">
          <span>{t("Clients")}</span>
          <span className="rc-mono">{over ? `${MAX_CLIENTS}+` : t("{n} ({g} × {size})", { n: clients, g: groups, size: CLIENTS_PER_BRACKET })}</span>
        </div>
        <div className="rc-row small">
          <span>{t("Rate")}</span>
          <span className="rc-mono">{t("${rate} per platform per {size} clients", { rate: PRICE_PER_PLATFORM_PER_BRACKET_USD, size: CLIENTS_PER_BRACKET })}</span>
        </div>
        <div className="rc-total">
          <span>{t("After the beta")}</span>
          <b className="rc-mono" dir="ltr">{price == null ? t("Custom") : platforms.length ? <>${Math.round(shown)}<small>/{t("mo")}</small></> : "$0"}</b>
        </div>
        <div className="rc-stamp" key={`${platforms.join()}-${clients}`}>{t("Free in beta")}</div>
        {cta && (
          <Link
            className={`btn lg block rc-cta ${platforms.length ? "" : "disabled"}`}
            aria-disabled={!platforms.length}
            href={platforms.length ? `/signup?platforms=${platforms.join(",")}&clients=${clients}` : "#pricing"}
          >
            {t("Start with this package")} →
          </Link>
        )}
      </div>
    </div>
  );
}
