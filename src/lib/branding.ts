// Turns an agency's brand colour into accent tokens that stay readable: text
// uses of the accent are darkened (light mode) or lightened (dark mode) until
// they reach 4.5:1 against the surface, and button ink flips black/white.

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v: string) => HEX.test(v);

type RGB = [number, number, number];
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as RGB;

function luminance([r, g, b]: RGB) {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Step toward `target` until `color` reaches `ratio` against `surface`.
function readable(color: string, surface: string, target: RGB, ratio = 4.5) {
  let c = toRgb(color);
  for (let i = 0; i < 20 && contrast(toHex(c), surface) < ratio; i++) c = mix(c, target, 0.1);
  return toHex(c);
}

const LIGHT_SURFACE = "#ffffff";
const DARK_SURFACE = "#12141c";
const rgba = (hex: string, a: number) => `rgba(${toRgb(hex).join(", ")}, ${a})`;

export function brandTokens(color: string | null | undefined) {
  if (!color || !isHex(color)) return null;
  const ink = (bg: string) => (contrast(bg, "#ffffff") >= 4.5 ? "#ffffff" : "#0b0b0b");
  // Buttons keep the exact brand colour; text/links use the readable variant.
  const lightText = readable(color, LIGHT_SURFACE, [0, 0, 0]);
  const darkFill = readable(color, DARK_SURFACE, [255, 255, 255], 3);
  const darkText = readable(color, DARK_SURFACE, [255, 255, 255]);
  return {
    light: { fill: color, ink: ink(color), text: lightText, soft: rgba(color, 0.1), glow: rgba(color, 0.16) },
    dark: { fill: darkFill, ink: ink(darkFill), text: darkText, soft: rgba(darkFill, 0.15), glow: rgba(darkFill, 0.24) },
  };
}

// CSS for the app shell, mirroring the theme selectors in globals.css. Values
// are generated from a validated hex, never from raw input.
export function brandCss(color: string | null | undefined) {
  const t = brandTokens(color);
  if (!t) return "";
  const block = (v: typeof t.light) =>
    `--accent:${v.fill};--accent-ink:${v.ink};--accent-text:${v.text};--accent-soft:${v.soft};--glow-1:${v.glow};`;
  // The exact brand colour (not lightened for dark mode), for brand surfaces like the sidebar.
  const brand = `--brand:${color};--brand-ink:${t.light.ink};`;
  return `:root,.theme-light,.theme-dark{${brand}}
:root,.theme-light{${block(t.light)}}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${block(t.dark)}}}
.theme-dark{${block(t.dark)}}`;
}

export const THEMES = ["dark", "light", "auto", "studio", "command", "bento", "nebula", "sahara", "noir", "brutal", "ocean", "swiss", "frost", "vivid", "flow"] as const;
export type Theme = (typeof THEMES)[number];

// Templates are complete looks (fonts, colours, layout) on top of a light or
// dark base. They bring their own palette, so the accent colour and style
// options only apply to the classic themes. `swatch` drives the picker tiles.
// `nav: "top"` turns the sidebar into a top bar on desktop (see globals.css).
export const THEME_INFO: Record<Theme, { label: string; hint: string; base: "dark" | "light" | null; template: boolean; nav?: "top"; swatch: { bg: string; card: string; accent: string } }> = {
  dark: { label: "Aurora", hint: "Dark with soft glows", base: "dark", template: false, swatch: { bg: "#07080d", card: "rgba(255,255,255,.07)", accent: "#8b7dff" } },
  light: { label: "Daylight", hint: "Bright and clean", base: "light", template: false, swatch: { bg: "#f3f4f9", card: "rgba(16,18,40,.06)", accent: "#5b4bf0" } },
  auto: { label: "Match device", hint: "Aurora or Daylight", base: null, template: false, swatch: { bg: "linear-gradient(90deg,#f3f4f9 50%,#07080d 50%)", card: "rgba(127,127,127,.18)", accent: "#5b4bf0" } },
  studio: { label: "Studio", hint: "Calm, editorial, light", base: "light", template: true, nav: "top", swatch: { bg: "#f6f4ef", card: "#ffffff", accent: "#1f3465" } },
  command: { label: "Command", hint: "Dense, dark, trading desk", base: "dark", template: true, swatch: { bg: "#0a0b0d", card: "#181b20", accent: "#39ff9f" } },
  bento: { label: "Bento", hint: "Bright, rounded tiles", base: "light", template: true, swatch: { bg: "#eef0f6", card: "#ffffff", accent: "#6c5cff" } },
  nebula: { label: "Nebula", hint: "Futuristic glass", base: "dark", template: true, swatch: { bg: "radial-gradient(circle at 20% 20%,#3a1670,#05060f 70%)", card: "rgba(255,255,255,.1)", accent: "#7df9ff" } },
  sahara: { label: "Sahara", hint: "Warm sand, made for MENA", base: "light", template: true, swatch: { bg: "linear-gradient(90deg,#2b1d14 22%,#f4ece1 22%)", card: "#fbf6ef", accent: "#c4703a" } },
  noir: { label: "Noir", hint: "Black and gold luxury", base: "dark", template: true, swatch: { bg: "#0c0b09", card: "#1a1812", accent: "#d4b46a" } },
  brutal: { label: "Brutal", hint: "Loud, bold, neo-brutalist", base: "light", template: true, swatch: { bg: "linear-gradient(90deg,#ffde59 22%,#fffbea 22%)", card: "#6ee7ff", accent: "#000000" } },
  ocean: { label: "Ocean", hint: "Airy light glass", base: "light", template: true, swatch: { bg: "linear-gradient(135deg,#cfe9ff,#d8f6ee 60%,#e4e0ff)", card: "rgba(255,255,255,.75)", accent: "#0a6cff" } },
  swiss: { label: "Swiss", hint: "Black, white and one red", base: "light", template: true, nav: "top", swatch: { bg: "linear-gradient(180deg,#000 18%,#fff 18%)", card: "#f2f2f2", accent: "#ff2a1a" } },
  frost: { label: "Frost", hint: "Frosted glass, navy and orange", base: "light", template: true, swatch: { bg: "linear-gradient(135deg,#e6ecf1,#c9d5de)", card: "rgba(255,255,255,.55)", accent: "#f08c1c" } },
  vivid: { label: "Vivid", hint: "Soft grey with electric blue", base: "light", template: true, swatch: { bg: "#eeeff2", card: "#e6e7eb", accent: "#2a2fff" } },
  flow: { label: "Flow", hint: "Deep violet with moving colour", base: "dark", template: true, swatch: { bg: "linear-gradient(135deg,#3b1f6e,#150f2b)", card: "#271b50", accent: "#ffc53d" } },
};

export const isTemplate = (t: string | null | undefined) => Boolean(t && THEME_INFO[t as Theme]?.template);

export const themeClass = (t: string | null | undefined) => {
  const info = t ? THEME_INFO[t as Theme] : undefined;
  if (!info?.base) return "";
  return info.template ? `theme-${info.base} tpl tpl-${t}${info.nav === "top" ? " tpl-nav-top" : ""}` : `theme-${info.base}`;
};

// Curated accents for the design picker (all readable after brandTokens()).
export const ACCENT_PRESETS = [
  { name: "Electric violet", hex: "#5b4bf0" },
  { name: "Ocean", hex: "#1f6feb" },
  { name: "Cyan", hex: "#0891b2" },
  { name: "Emerald", hex: "#059669" },
  { name: "Sunset", hex: "#ea580c" },
  { name: "Magenta", hex: "#c026d3" },
  { name: "Rose", hex: "#e11d48" },
  { name: "Navy", hex: "#1f3465" },
];

export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
export const LOGO_MAX_BYTES = 300_000;

// ---------- style (beyond colour) ----------
// Each option maps to a class on the app shell (see globals.css).
export const STYLE_OPTIONS = {
  font: { label: "Font", choices: [["geist", "Geist"], ["inter", "Inter"], ["grotesk", "Space Grotesk"], ["plex", "IBM Plex Sans"]] },
  radius: { label: "Corners", choices: [["sharp", "Sharp"], ["rounded", "Rounded"], ["round", "Extra round"]] },
  density: { label: "Density", choices: [["comfortable", "Comfortable"], ["compact", "Compact"]] },
  effects: { label: "Effects", choices: [["glow", "Glow & glass"], ["subtle", "Subtle"], ["flat", "Flat"]] },
  background: { label: "Background", choices: [["grid", "Aurora + grid"], ["aurora", "Aurora"], ["plain", "Plain"]] },
  numbers: { label: "Numbers", choices: [["mono", "Monospace"], ["sans", "Same as text"]] },
  sidebar: { label: "Sidebar", choices: [["glass", "Glass"], ["solid", "Solid"], ["brand", "Brand colour"]] },
} as const;
export type StyleKey = keyof typeof STYLE_OPTIONS;
export type DesignStyle = { [K in StyleKey]: (typeof STYLE_OPTIONS)[K]["choices"][number][0] };
export const STYLE_KEYS = Object.keys(STYLE_OPTIONS) as StyleKey[];

export const DEFAULT_STYLE: DesignStyle = {
  font: "geist",
  radius: "rounded",
  density: "comfortable",
  effects: "glow",
  background: "grid",
  numbers: "mono",
  sidebar: "glass",
};

const validChoice = (k: StyleKey, v: unknown) => (STYLE_OPTIONS[k].choices as readonly (readonly [string, string])[]).some(([c]) => c === v);

// Keeps only known keys with known values (others dropped → fall through to defaults).
export function sanitizeStyle(raw: unknown): Partial<DesignStyle> {
  const out: Partial<Record<StyleKey, string>> = {};
  if (raw && typeof raw === "object") for (const k of STYLE_KEYS) if (validChoice(k, (raw as Record<string, unknown>)[k])) out[k] = (raw as Record<string, string>)[k];
  return out as Partial<DesignStyle>;
}

export function resolveStyle(...layers: unknown[]): DesignStyle {
  return Object.assign({}, DEFAULT_STYLE, ...layers.map(sanitizeStyle));
}

export function styleClasses(s: DesignStyle) {
  return STYLE_KEYS.map((k) => `${k}-${s[k]}`).join(" ");
}
