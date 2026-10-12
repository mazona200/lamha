"use client";

import { useState } from "react";

// Swatch picker + hex text box that stay in sync; the text box is what submits.
export function ColorField({ name, defaultValue, fallback }: { name: string; defaultValue: string; fallback: string }) {
  const [value, setValue] = useState(defaultValue);
  const valid = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <span className="row" style={{ alignItems: "center", flexWrap: "nowrap" }}>
      <input
        type="color"
        value={valid ? value : fallback}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Pick colour"
        style={{ width: 44, height: 36, padding: 2, flex: "none" }}
      />
      <input name={name} value={value} onChange={(e) => setValue(e.target.value.trim())} placeholder="#1f3465" style={{ flex: 1 }} aria-label="Colour hex code" />
    </span>
  );
}
