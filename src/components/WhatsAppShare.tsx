"use client";

import { useState } from "react";

// Opens WhatsApp (app or web) with the summary already typed — to the
// client's saved number if there is one, otherwise the user picks a chat.
export function WhatsAppShare({ en, ar, phone }: { en: string; ar: string; phone: string | null }) {
  const [lang, setLang] = useState<"en" | "ar">("en");
  const [copied, setCopied] = useState(false);
  const text = lang === "en" ? en : ar;
  const href = `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="tabs" role="tablist" aria-label="Language" style={{ justifySelf: "start" }}>
        <button type="button" role="tab" aria-selected={lang === "en"} onClick={() => setLang("en")}>English</button>
        <button type="button" role="tab" aria-selected={lang === "ar"} onClick={() => setLang("ar")}>العربية</button>
      </div>
      <pre className="wa-preview" dir={lang === "ar" ? "rtl" : "ltr"}>{text}</pre>
      <div className="row">
        <a className="btn wa" href={href} target="_blank" rel="noreferrer">
          Open in WhatsApp{phone ? ` (+${phone})` : ""}
        </a>
        <button
          type="button"
          className="btn secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied ✓" : "Copy text"}
        </button>
      </div>
      {!phone && <p className="small subtle">Tip: save the client’s WhatsApp number under “Client settings” to send straight to them.</p>}
    </div>
  );
}
