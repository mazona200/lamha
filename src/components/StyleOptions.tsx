"use client";

import { DEFAULT_STYLE, STYLE_KEYS, STYLE_OPTIONS, type DesignStyle, type StyleKey } from "@/lib/branding";

const label = (k: StyleKey, v: string) => (STYLE_OPTIONS[k].choices as readonly (readonly [string, string])[]).find(([c]) => c === v)?.[1] ?? v;

// Segmented controls for font, corners, density, effects, background, numbers
// and sidebar. With `inherit`, each row starts with "Default" (= the agency's).
export function StyleOptions({
  value,
  onChange,
  inherit,
}: {
  value: Partial<DesignStyle>;
  onChange: (v: Partial<DesignStyle>) => void;
  // When set, the person can leave a row on the agency's value.
  inherit?: DesignStyle;
}) {
  return (
    <div className="style-options">
      {STYLE_KEYS.map((k) => {
        const current = value[k];
        const choices = STYLE_OPTIONS[k].choices as readonly (readonly [string, string])[];
        return (
          <div key={k} className="style-row" role="group" aria-label={STYLE_OPTIONS[k].label}>
            <span className="style-label">{STYLE_OPTIONS[k].label}</span>
            <div className="seg-group">
              {inherit && (
                <button type="button" aria-pressed={current === undefined} title={`Agency: ${label(k, inherit[k])}`} onClick={() => { const n = { ...value }; delete n[k]; onChange(n); }}>
                  Default
                </button>
              )}
              {choices.map(([c, l]) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={inherit ? current === c : (current ?? DEFAULT_STYLE[k]) === c}
                  onClick={() => onChange({ ...value, [k]: c })}
                  style={k === "font" ? { fontFamily: c === "geist" ? "var(--font-sans)" : `var(--ff-${c})` } : undefined}
                >
                  {l}
                </button>
              ))}
            </div>
            <input type="hidden" name={`style.${k}`} value={current ?? ""} />
          </div>
        );
      })}
    </div>
  );
}
