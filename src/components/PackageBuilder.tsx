"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { brackets, CLIENTS_PER_BRACKET, MAX_CLIENTS, monthlyPrice, PACKAGE_SOURCES, PRICE_PER_PLATFORM_PER_BRACKET_USD, type Package, type PackageSource } from "@/lib/plans";

// Pick platforms and number of clients; the price updates as you go. In a
// form it submits `platforms` (checkboxes) and `clients`; with `cta` it links
// to sign-up with the choice filled in.
export function PackageBuilder({ initial, cta = false, compact = false }: { initial: Package; cta?: boolean; compact?: boolean }) {
  const t = useT();
  const [platforms, setPlatforms] = useState<PackageSource[]>(initial.platforms);
  const [clients, setClients] = useState(initial.clients);
  const pkg = { platforms, clients };
  const price = monthlyPrice(pkg);
  const toggle = (k: PackageSource) => setPlatforms((p) => (p.includes(k) ? p.filter((x) => x !== k) : PACKAGE_SOURCES.map((s) => s.key).filter((x) => x === k || p.includes(x))));
  const over = clients > MAX_CLIENTS;

  return (
    <div className={`pkg ${compact ? "compact" : ""}`}>
      <fieldset className="pkg-platforms">
        <legend className="small">{t("Platforms you run ads on")}</legend>
        {PACKAGE_SOURCES.map((s) => (
          <label key={s.key} className="pkg-platform">
            <input type="checkbox" name="platforms" value={s.key} checked={platforms.includes(s.key)} onChange={() => toggle(s.key)} />
            <span>
              <b>{t(s.label)}</b>
              {!compact && <span className="small muted">{t(s.detail)}</span>}
            </span>
          </label>
        ))}
      </fieldset>

      <label className="pkg-clients">
        <span className="between small">
          <span>{t("Clients you manage")}</span>
          <b className="pkg-count">{over ? `${MAX_CLIENTS}+` : clients}</b>
        </span>
        <input type="range" min={1} max={MAX_CLIENTS + 1} step={1} value={clients} onChange={(e) => setClients(Number(e.target.value))} aria-valuetext={over ? `${MAX_CLIENTS}+` : String(clients)} />
        <input type="hidden" name="clients" value={clients} />
      </label>

      <div className="pkg-price" aria-live="polite">
        <div>
          <b>{t("Free")}</b> <span className="small muted">{t("during the beta")}</span>
        </div>
        <div className="small muted">
          {platforms.length === 0
            ? t("Pick at least one platform.")
            : price == null
              ? t("After the beta: priced for you (over {n} clients)", { n: MAX_CLIENTS })
              : t("After the beta: ${price}/month · {p} platforms × {b} groups of {size} clients × ${rate}", { price, p: platforms.length, b: brackets(clients), size: CLIENTS_PER_BRACKET, rate: PRICE_PER_PLATFORM_PER_BRACKET_USD })}
        </div>
      </div>

      {cta && (
        <Link
          className={`btn lg block ${platforms.length ? "" : "disabled"}`}
          aria-disabled={!platforms.length}
          href={platforms.length ? `/signup?platforms=${platforms.join(",")}&clients=${clients}` : "#pricing"}
        >
          {t("Start with this package")}
        </Link>
      )}
    </div>
  );
}
