"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import type { Result } from "@/app/app/actions";
import { ACCENT_PRESETS, brandTokens, isHex, resolveStyle, styleClasses, THEME_INFO, THEMES, themeClass, type DesignStyle, type Theme } from "@/lib/branding";
import { StyleOptions } from "./StyleOptions";
import { PreviewDashboard, ThemeTiles } from "./DesignPicker";
import { useClosingAction } from "./Tabs";
import { useT } from "@/lib/i18n/client";

const DEFAULT_ACCENT = "#5b4bf0";
const TEMPLATES = THEMES.filter((k) => THEME_INFO[k].template);
const CLASSICS = THEMES.filter((k) => !THEME_INFO[k].template);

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
  const tr = useT();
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
  const template = THEME_INFO[effTheme]?.template ?? false;
  const dark = THEME_INFO[effTheme]?.base === "dark" || (effTheme === "auto" && deviceDark);
  const tk = dark ? tokens.dark : tokens.light;
  const previewStyle = { "--accent": tk.fill, "--accent-ink": tk.ink, "--accent-text": tk.text, "--accent-soft": tk.soft, "--glow-1": tk.glow, "--brand": isHex(effColor) ? effColor : DEFAULT_ACCENT, "--brand-ink": tokens.light.ink } as React.CSSProperties;
  const agencyAccent = agency.color ?? DEFAULT_ACCENT;

  return (
    <form action={formAction} className="grid-2" style={{ alignItems: "start" }}>
      <input type="hidden" name="theme" value={theme ?? ""} />
      <input type="hidden" name="color" value={color ?? ""} />
      <fieldset disabled={pending} className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 22, minWidth: 0 }}>
        <p className="small muted">{tr("Only you see this. Your agency’s logo stays the same.")}</p>
        <div className="stack">
          <h3>{tr("Template")}</h3>
          <ThemeTiles keys={[null, ...TEMPLATES]} value={theme} onPick={setTheme} agency={agency.theme} accent={tokens} />
          <h3 style={{ marginTop: 6 }}>{tr("Or a classic theme")}</h3>
          <ThemeTiles keys={CLASSICS} value={theme} onPick={setTheme} accent={tokens} />
        </div>

        {template && <p className="notice small">{tr("Templates come with their own colours, fonts and layout. Pick a classic theme to use an accent colour and style options.")}</p>}
        <div className="stack" hidden={template}>
          <h3>{tr("Accent colour")}</h3>
          <div className="swatches" role="group" aria-label={tr("Accent colour")}>
            <button type="button" className="swatch agency" title={tr("Agency default")} aria-label={tr("Agency default colour")} aria-pressed={color === null} onClick={() => setColor(null)} style={{ background: agencyAccent, color: agencyAccent }}>
              <span aria-hidden>A</span>
            </button>
            {ACCENT_PRESETS.map((p) => (
              <button key={p.hex} type="button" className="swatch" title={tr(p.name)} aria-label={tr(p.name)} aria-pressed={color === p.hex} onClick={() => setColor(p.hex)} style={{ background: p.hex, color: p.hex }} />
            ))}
            <label className="swatch" title={tr("Custom colour")} style={{ background: "conic-gradient(#f43f5e,#f59e0b,#22c55e,#06b6d4,#6366f1,#d946ef,#f43f5e)", display: "grid", placeItems: "center", overflow: "hidden" }}>
              <span className="sr-only">{tr("Custom colour")}</span>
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
          <span className="small subtle">{tr("The “A” swatch is your agency’s colour.")}</span>
        </div>

        <div className="stack" hidden={template}>
          <h3>{tr("Style")}</h3>
          <StyleOptions value={style} onChange={setStyle} inherit={agencyStyle} />
        </div>

        {state && <div className={`notice ${state.ok ? "ok" : "err"}`} role="status">{state.message}</div>}
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button type="button" className="btn ghost" onClick={() => { setTheme(null); setColor(null); setStyle({}); }}>
            {tr("Back to agency default")}
          </button>
          <button className="btn" type="submit">{pending ? tr("Saving…") : tr("Save my design")}</button>
        </div>
      </fieldset>

      <div className="stack" style={{ position: "sticky", top: 0 }}>
        <span className="small subtle">{tr("Live preview")}</span>
        <div
          className={`preview-frame backdrop ${template ? themeClass(effTheme) : `${themeClass(dark ? "dark" : "light")} ${styleClasses(resolveStyle(agency.style, style))}`}`}
          style={template ? undefined : previewStyle}
        >
          <PreviewDashboard workspace={workspace} logo={logo} />
        </div>
      </div>
    </form>
  );
}
