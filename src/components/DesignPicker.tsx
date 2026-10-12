"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import type { Result } from "@/app/app/actions";
import { ACCENT_PRESETS, brandTokens, isHex, resolveStyle, styleClasses, themeClass, type DesignStyle, type Theme } from "@/lib/branding";
import { StyleOptions } from "./StyleOptions";

const THEME_OPTIONS: { key: Theme; label: string; hint: string }[] = [
  { key: "dark", label: "Aurora (dark)", hint: "Futuristic glow" },
  { key: "light", label: "Daylight", hint: "Bright and clean" },
  { key: "auto", label: "Match device", hint: "Follows OS setting" },
];

// Live preview + controls for theme, accent colour and logo. Used at sign-up
// (Make it yours) and in Settings.
export function DesignPicker({
  action,
  initial,
  workspace,
  submitLabel,
  next,
}: {
  action: (prev: Result | null, fd: FormData) => Promise<Result>;
  initial: { theme: Theme; color: string | null; logo: string | null; style?: Partial<DesignStyle> | null };
  workspace: string;
  submitLabel: string;
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [theme, setTheme] = useState<Theme>(initial.theme);
  const [color, setColor] = useState(initial.color ?? ACCENT_PRESETS[0].hex);
  const [logo, setLogo] = useState<string | null>(initial.logo);
  const [style, setStyle] = useState<Partial<DesignStyle>>(resolveStyle(initial.style));
  const [removeLogo, setRemoveLogo] = useState(false);
  const [deviceDark, setDeviceDark] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setDeviceDark(mq.matches);
    const on = (e: MediaQueryListEvent) => setDeviceDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const valid = isHex(color);
  const tokens = useMemo(() => brandTokens(valid ? color : ACCENT_PRESETS[0].hex)!, [color, valid]);
  const previewDark = theme === "dark" || (theme === "auto" && deviceDark);
  const t = previewDark ? tokens.dark : tokens.light;
  const previewStyle = {
    "--accent": t.fill,
    "--accent-ink": t.ink,
    "--accent-text": t.text,
    "--accent-soft": t.soft,
    "--glow-1": t.glow,
    "--brand": valid ? color : ACCENT_PRESETS[0].hex,
    "--brand-ink": tokens.light.ink,
  } as React.CSSProperties;

  const onLogo = (file: File | undefined) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      setLogo(String(r.result));
      setRemoveLogo(false);
    };
    r.readAsDataURL(file);
  };

  return (
    <form action={formAction} className="grid-2" style={{ alignItems: "start" }}>
      <input type="hidden" name="theme" value={theme} />
      <input type="hidden" name="brandColor" value={valid ? color : ""} />
      {next && <input type="hidden" name="next" value={next} />}
      {removeLogo && <input type="hidden" name="removeLogo" value="on" />}

      <fieldset disabled={pending} className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 22, minWidth: 0 }}>
        <div className="stack">
          <h3>Theme</h3>
          <div className="theme-options" role="group" aria-label="Theme">
            {THEME_OPTIONS.map((o) => (
              <button key={o.key} type="button" className="theme-option" aria-pressed={theme === o.key} onClick={() => setTheme(o.key)}>
                <span className={`mini ${o.key === "auto" ? "" : themeClass(o.key)}`} aria-hidden style={{ background: o.key === "dark" ? "#07080d" : o.key === "light" ? "#f3f4f9" : "linear-gradient(90deg,#f3f4f9 50%,#07080d 50%)" }}>
                  <MiniPreview accent={tokens[o.key === "light" ? "light" : "dark"].fill} dark={o.key === "dark"} split={o.key === "auto"} />
                </span>
                <span className="label">{o.label}</span>
                <span className="small subtle" style={{ textAlign: "center", marginTop: -6 }}>{o.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <h3>Accent colour</h3>
          <div className="swatches" role="group" aria-label="Accent colour">
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.hex}
                type="button"
                className="swatch"
                title={p.name}
                aria-label={p.name}
                aria-pressed={color.toLowerCase() === p.hex}
                onClick={() => setColor(p.hex)}
                style={{ background: p.hex, color: p.hex }}
              />
            ))}
            <label className="swatch" title="Custom colour" style={{ background: "conic-gradient(#f43f5e,#f59e0b,#22c55e,#06b6d4,#6366f1,#d946ef,#f43f5e)", display: "grid", placeItems: "center", overflow: "hidden" }}>
              <span className="sr-only">Custom colour</span>
              <input type="color" value={valid ? color : "#5b4bf0"} onChange={(e) => setColor(e.target.value)} style={{ opacity: 0, width: "100%", height: "100%", cursor: "pointer" }} />
            </label>
          </div>
          <label className="field" style={{ maxWidth: 220 }}>
            Hex code
            <input value={color} onChange={(e) => setColor(e.target.value.trim())} placeholder="#5b4bf0" aria-invalid={!valid} />
          </label>
        </div>

        <div className="stack">
          <h3>Style</h3>
          <StyleOptions value={style} onChange={setStyle} />
        </div>

        <div className="stack">
          <h3>Logo <span className="subtle small" style={{ fontWeight: 400 }}>(optional)</span></h3>
          <label className="field">
            <span>PNG, JPG, WebP or SVG under 300 KB. A wide logo works best.</span>
            <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => onLogo(e.target.files?.[0])} />
          </label>
          {logo && (
            <button type="button" className="btn ghost sm" style={{ justifySelf: "start" }} onClick={() => { setLogo(null); setRemoveLogo(true); }}>
              Remove logo
            </button>
          )}
        </div>

        {state && !state.ok && <div className="notice err" role="alert">{state.message}</div>}
        {state?.ok && <div className="notice ok" role="status">{state.message}</div>}
        <div className="row">
          <button className="btn lg" type="submit">{pending ? "Saving…" : submitLabel}</button>
        </div>
      </fieldset>

      <div className="stack" style={{ position: "sticky", top: 24 }}>
        <span className="small subtle">Live preview</span>
        <div className={`preview-frame backdrop ${previewDark ? "theme-dark" : "theme-light"} ${styleClasses(resolveStyle(style))}`} style={{ ...previewStyle, background: undefined }}>
          <PreviewDashboard workspace={workspace} logo={logo} />
        </div>
      </div>
    </form>
  );
}

export function MiniPreview({ accent, dark, split }: { accent: string; dark: boolean; split: boolean }) {
  const card = dark ? "rgba(255,255,255,.07)" : "rgba(16,18,40,.06)";
  return (
    <span style={{ position: "absolute", inset: 8, display: "grid", gridTemplateColumns: "18% 1fr", gap: 6 }}>
      <span style={{ borderRadius: 4, background: split ? "rgba(127,127,127,.18)" : card }} />
      <span style={{ display: "grid", gridTemplateRows: "10px 1fr", gap: 6 }}>
        <span style={{ width: "55%", borderRadius: 3, background: accent, boxShadow: `0 0 10px ${accent}` }} />
        <span style={{ borderRadius: 4, background: split ? "rgba(127,127,127,.18)" : card }} />
      </span>
    </span>
  );
}

export function PreviewDashboard({ workspace, logo }: { workspace: string; logo: string | null }) {
  const bars = [38, 52, 45, 61, 57, 72, 66, 80, 74, 88];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", minHeight: 300 }}>
      <div className="sidebar">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="brand-logo on-light" style={{ maxWidth: 96, maxHeight: 26 }} />
        ) : (
          <span className="brand" style={{ padding: 0 }}>
            <span className="brand-mark" style={{ width: 22, height: 22, fontSize: 11 }}>{workspace[0]?.toUpperCase() ?? "A"}</span>
          </span>
        )}
        {["Overview", "Clients", "Connections"].map((l, i) => (
          <span key={l} className="nav-link" aria-current={i === 0 ? "page" : undefined} style={{ fontSize: 11, padding: "5px 8px" }}>{l}</span>
        ))}
      </div>
      <div style={{ padding: 14, display: "grid", gap: 10, alignContent: "start", color: "var(--text)" }}>
        <div style={{ fontWeight: 650, fontSize: 15, letterSpacing: "-0.02em" }}>Overview</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {[["Spend", "EGP 1.4M"], ["Results", "18,940"], ["CPR", "EGP 74"]].map(([l, v], i) => (
            <div key={l} className={`kpi${i === 0 ? " primary" : ""}`} style={{ padding: 8, gap: 2 }}>
              <span className="label" style={{ fontSize: 10 }}>{l}</span>
              <span className="value" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{v}</span>
            </div>
          ))}
        </div>
        <div className="card" style={{ padding: 10, display: "flex", alignItems: "end", gap: 5, height: 110 }}>
          {bars.map((h, i) => (
            <span key={i} style={{ flex: 1, height: `${h}%`, borderRadius: "4px 4px 0 0", background: "var(--accent)", opacity: 0.35 + (i / bars.length) * 0.65, boxShadow: i === bars.length - 1 ? "0 0 14px var(--accent)" : undefined }} />
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <span className="btn sm" style={{ pointerEvents: "none" }}>Primary button</span>
          <span className="badge accent">Accent</span>
        </div>
      </div>
    </div>
  );
}
