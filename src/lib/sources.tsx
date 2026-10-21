import type { Source } from "./db/schema";
import type { T } from "./i18n";
import { SOURCE_ICON } from "./sourceIcons";

// Fixed order + fixed colour per source, so a source keeps its colour whatever
// is filtered (validated palette slots 1–5).
export const SOURCE_ORDER: Source[] = ["meta", "google", "tiktok", "snapchat", "amazon", "talabat", "hungerstation", "noonminutes", "manual"];

export const SOURCE_LABEL: Record<Source, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  amazon: "Amazon",
  talabat: "Talabat",
  hungerstation: "HungerStation",
  noonminutes: "Noon Minutes",
  manual: "Manual",
};

export const SOURCE_COLOR: Record<Source, string> = {
  meta: "var(--meta)",
  google: "var(--google)",
  tiktok: "var(--tiktok)",
  snapchat: "var(--snapchat)",
  amazon: "var(--amazon)",
  talabat: "var(--talabat)",
  hungerstation: "var(--hungerstation)",
  noonminutes: "var(--noonminutes)",
  manual: "var(--manual)",
};

// The platform's mark in its series colour: the colour keeps identifying the
// platform in charts, the shape is a second cue (colour-blind readers, print).
// `tile`: white mark on a filled square (Connections cards).
export function SourceIcon({ s, size = 14, tile = false, title }: { s: Source; size?: number; tile?: boolean; title?: string }) {
  const icon = SOURCE_ICON[s];
  const mark = (
    <svg
      viewBox="0 0 24 24"
      width={tile ? size * 0.6 : size}
      height={tile ? size * 0.6 : size}
      className="source-icon"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ color: tile ? "#fff" : SOURCE_COLOR[s], flex: "none" }}
    >
      {icon.stroke ? (
        <path d={icon.d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d={icon.d} fill="currentColor" />
      )}
    </svg>
  );
  if (!tile) return mark;
  return (
    <span className="source-tile" style={{ background: SOURCE_COLOR[s], width: size, height: size }} aria-hidden={title ? undefined : true}>
      {mark}
    </span>
  );
}

// Pass `t` so "Manual" is translated (the platform names are brands and stay as is).
export function SourceChip({ s, t }: { s: Source; t?: T }) {
  return (
    <span className="chip">
      <SourceIcon s={s} />
      {t ? t(SOURCE_LABEL[s]) : SOURCE_LABEL[s]}
    </span>
  );
}

// Several platforms in a row (tables, client cards), named for screen readers.
export function SourceIcons({ list, t }: { list: Source[]; t?: T }) {
  const names = list.map((s) => (t ? t(SOURCE_LABEL[s]) : SOURCE_LABEL[s])).join(t ? t(", ") : ", ");
  return (
    <span className="source-icons" title={names} aria-label={names} role="img">
      {list.map((s) => <SourceIcon key={s} s={s} />)}
    </span>
  );
}
