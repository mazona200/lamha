"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import type { Result } from "@/app/app/actions";
import { ACCENT_PRESETS, brandTokens, isHex, resolveStyle, styleClasses, themeClass, type DesignStyle, type Theme } from "@/lib/branding";
import { StyleOptions } from "./StyleOptions";
import { MiniPreview, PreviewDashboard } from "./DesignPicker";
import { useClosingAction } from "./Tabs";

const DEFAULT_ACCENT = "#5b4bf0";
const THEME_LABEL: Record<Theme, string> = { dark: "Aurora (dark)", light: "Daylight", auto: "Match device" };

// A person's own theme and accent. "Agency default" (empty) follows the workspace design.
export function PersonalDesign({
  initial,
  agency,
  workspace,
  logo,
  action,
}: {
  initial: { theme: Theme | null; color: string | null; style?: Partial<DesignStyle> | null };
  agency: { theme: Theme; color: string | null; style?: Partial<DesignStyle> | null };
  workspace: string;
  logo: string | null;
  action: (prev: Result | null, fd: FormData) => Promise<Result>;
}) {
  const [state, formAction, pending] = useActionState(useClosingAction(action), null);
  const [theme, setTheme] = useState<Theme | null>(initial.theme);
  const [color, setColor] = useState<string | null>(initial.color);
  const [custom, setCustom] = useState(initial.color ?? "");
  const [style, setStyle] = useState<Partial<DesignStyle>>(initial.style ?? {});
  const agencyStyle = resolveStyle(agency.style);
  const [deviceDark, setDeviceDark] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setDeviceDark(mq.matches);
    const on = (e: MediaQueryListEvent) => setDeviceDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const effTheme = theme ?? agency.theme;
  const effColor = color ?? agency.color ?? DEFAULT_ACCENT;
  const tokens = useMemo(() => brandTokens(isHex(effColor) ? effColor : DEFAULT_ACCENT)!, [effColor]);
  const dark = effTheme === "dark" || (effTheme === "auto" && deviceDark);
  const t = dark ? tokens.dark : tokens.light;
  const previewStyle = { "--accent": t.fill, "--accent-ink": t.ink, "--accent-text": t.text, "--accent-soft": t.soft, "--glow-1": t.glow, "--brand": isHex(effColor) ? effColor : DEFAULT_ACCENT, "--brand-ink": tokens.light.ink } as React.CSSProperties;
  const agencyAccent = agency.color ?? DEFAULT_ACCENT;

  const themeOptions: { key: Theme | null; label: string; hint: string }[] = [
    { key: null, label: "Agency default", hint: THEME_LABEL[agency.theme] },
    { key: "dark", label: "Aurora", hint: "Dark, futuristic" },
    { key: "light", label: "Daylight", hint: "Bright and clean" },
    { key: "auto", label: "Match device", hint: "Follows your OS" },
  ];

  return (
    <form action={formAction} className="grid-2" style={{ alignItems: "start" }}>
      <input type="hidden" name="theme" value={theme ?? ""} />
      <input type="hidden" name="color" value={color ?? ""} />
      <fieldset disabled={pending} className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 22, minWidth: 0 }}>
        <p className="small muted">Only you see this. Your agency’s logo stays the same.</p>
        <div className="stack">
          <h3>Theme</h3>
          <div className="theme-options four" role="group" aria-label="Theme">
            {themeOptions.map((o) => {
              const k = o.key ?? agency.theme;
              return (
                <button key={o.label} type="button" className="theme-option" aria-pressed={theme === o.key} onClick={() => setTheme(o.key)}>
                  <span className="mini" aria-hidden style={{ background: k === "dark" ? "#07080d" : k === "light" ? "#f3f4f9" : "linear-gradient(90deg,#f3f4f9 50%,#07080d 50%)" }}>
                    <MiniPreview accent={tokens[k === "light" ? "light" : "dark"].fill} dark={k === "dark"} split={k === "auto"} />
                  </span>
                  <span className="label">{o.label}</span>
                  <span className="small subtle" style={{ textAlign: "center", marginTop: -6 }}>{o.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack">
          <h3>Accent colour</h3>
          <div className="swatches" role="group" aria-label="Accent colour">
            <button type="button" className="swatch agency" title="Agency default" aria-label="Agency default colour" aria-pressed={color === null} onClick={() => setColor(null)} style={{ background: agencyAccent, color: agencyAccent }}>
              <span aria-hidden>A</span>
            </button>
            {ACCENT_PRESETS.map((p) => (
              <button key={p.hex} type="button" className="swatch" title={p.name} aria-label={p.name} aria-pressed={color === p.hex} onClick={() => setColor(p.hex)} style={{ background: p.hex, color: p.hex }} />
            ))}
            <label className="swatch" title="Custom colour" style={{ background: "conic-gradient(#f43f5e,#f59e0b,#22c55e,#06b6d4,#6366f1,#d946ef,#f43f5e)", display: "grid", placeItems: "center", overflow: "hidden" }}>
              <span className="sr-only">Custom colour</span>
              <input
                type="color"
                value={isHex(custom) ? custom : DEFAULT_ACCENT}
                onChange={(e) => {
                  setCustom(e.target.value);
                  setColor(e.target.value);
                }}
                style={{ opacity: 0, width: "100%", height: "100%", cursor: "pointer" }}
              />
            </label>
          </div>
          <span className="small subtle">The “A” swatch is your agency’s colour.</span>
        </div>

        <div className="stack">
          <h3>Style</h3>
          <StyleOptions value={style} onChange={setStyle} inherit={agencyStyle} />
        </div>

        {state && <div className={`notice ${state.ok ? "ok" : "err"}`} role="status">{state.message}</div>}
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button type="button" className="btn ghost" onClick={() => { setTheme(null); setColor(null); setStyle({}); }}>
            Back to agency default
          </button>
          <button className="btn" type="submit">{pending ? "Saving…" : "Save my design"}</button>
        </div>
      </fieldset>

      <div className="stack" style={{ position: "sticky", top: 0 }}>
        <span className="small subtle">Live preview</span>
        <div className={`preview-frame backdrop ${themeClass(dark ? "dark" : "light")} ${styleClasses(resolveStyle(agency.style, style))}`} style={previewStyle}>
          <PreviewDashboard workspace={workspace} logo={logo} />
        </div>
      </div>
    </form>
  );
}
