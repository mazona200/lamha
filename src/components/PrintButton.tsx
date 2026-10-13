"use client";

// Opens the browser's print dialog; "Save as PDF" there gives a clean PDF
// (the app chrome is hidden by the print styles in globals.css).
export function PrintButton({ label = "Download PDF / print" }: { label?: string }) {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      {label}
    </button>
  );
}
