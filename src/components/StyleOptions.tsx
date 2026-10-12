"use client";

import { DEFAULT_STYLE, STYLE_KEYS, STYLE_OPTIONS, type DesignStyle, type StyleKey } from "@/lib/branding";

const label = (k: StyleKey, v: string) => (STYLE_OPTIONS[k].choices as readonly (readonly [string, string])[]).find(([c]) => c === v)?.[1] ?? v;

// A tiny visual of each choice, so options are recognisable at a glance.
function Glyph({ k, c }: { k: StyleKey; c: string }) {
  switch (k) {
    case "font":
      return <span className="glyph-text" style={{ fontFamily: c === "geist" ? "var(--font-sans)" : `var(--ff-${c})` }}>Aa</span>;
    case "radius":
      return <span className="glyph-box" style={{ borderRadius: c === "sharp" ? 1 : c === "rounded" ? 4 : 7 }} />;
    case "density":
      return (
        <span className="glyph-lines" style={{ gap: c === "compact" ? 2 : 5 }}>
          <i /><i /><i />
        </span>
      );
    case "effects":
      return <span className="glyph-dot" style={{ boxShadow: c === "glow" ? "0 0 10px 2px currentColor" : c === "subtle" ? "0 0 4px currentColor" : "none" }} />;
    case "background":
      return <span className={`glyph-bg bg-${c}`} />;
    case "numbers":
      return <span className="glyph-text" style={{ fontFamily: c === "mono" ? "var(--font-mono)" : "inherit" }}>123</span>;
    case "sidebar":
      return <span className={`glyph-side side-${c}`}><i /></span>;
  }
}

// One card per option with a segmented control. With `inherit`, each card
// starts with "Default" (= the agency's choice).
export function StyleOptions({
  value,
  onChange,
  inherit,
}: {
  value: Partial<DesignStyle>;
  onChange: (v: Partial<DesignStyle>) => void;
  // When set, the person can leave an option on the agency's value.
  inherit?: DesignStyle;
}) {
  return (
    <div className="style-options">
      {STYLE_KEYS.map((k) => {
        const current = value[k];
        const effective = current ?? inherit?.[k] ?? DEFAULT_STYLE[k];
        const choices = STYLE_OPTIONS[k].choices as readonly (readonly [string, string])[];
        return (
          <div key={k} className="style-card">
            <div className="style-card-head">
              <span className="style-title">{STYLE_OPTIONS[k].label}</span>
              <span className="style-current">{label(k, effective)}{inherit && current === undefined ? " · agency" : ""}</span>
            </div>
            <div className="segmented" role="radiogroup" aria-label={STYLE_OPTIONS[k].label}>
              {inherit && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={current === undefined}
                  title={`Follow the agency (${label(k, inherit[k])})`}
                  onClick={() => {
                    const n = { ...value };
                    delete n[k];
                    onChange(n);
                  }}
                >
                  <span className="glyph-text">↺</span>
                  <span className="seg-label">Default</span>
                </button>
              )}
              {choices.map(([c, l]) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={inherit ? current === c : effective === c}
                  onClick={() => onChange({ ...value, [k]: c })}
                >
                  <Glyph k={k} c={c} />
                  <span className="seg-label">{l}</span>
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
