"use client";

import { useT } from "@/lib/i18n/client";

// Opens the browser's print dialog; "Save as PDF" there gives a clean PDF
// (the app chrome is hidden by the print styles in globals.css).
export function PrintButton({ label }: { label?: string }) {
  const t = useT();
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      {label ?? t("Download PDF / print")}
    </button>
  );
}
