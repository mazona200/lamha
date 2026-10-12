"use client";

import { useState } from "react";

// Opens WhatsApp (app or web) with the summary already typed — to the
// client's saved number if there is one, otherwise the user picks a chat.
export function WhatsAppShare({ en, ar, phone, ai }: { en: string; ar: string; phone: string | null; ai?: { clientSlug: string; from: string; to: string } }) {
  const [lang, setLang] = useState<"en" | "ar">("en");
  const [copied, setCopied] = useState(false);
  const [aiText, setAiText] = useState<{ en?: string; ar?: string }>({});
  const [writing, setWriting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const text = aiText[lang] ?? (lang === "en" ? en : ar);
  const writeWithAi = async () => {
    if (!ai) return;
    setWriting(true);
    setAiError(null);
    try {
      const res = await fetch("/api/analyst/summary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...ai, lang }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "AI is unavailable right now.");
      setAiText((t) => ({ ...t, [lang]: body.text }));
    } catch (e) {
      setAiError((e as Error).message);
    } finally {
      setWriting(false);
    }
  };
  const href = `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="tabs" role="tablist" aria-label="Language" style={{ justifySelf: "start" }}>
        <button type="button" role="tab" aria-selected={lang === "en"} onClick={() => setLang("en")}>English</button>
        <button type="button" role="tab" aria-selected={lang === "ar"} onClick={() => setLang("ar")}>العربية</button>
      </div>
      <pre className="wa-preview" dir={lang === "ar" ? "rtl" : "ltr"} aria-busy={writing} style={{ opacity: writing ? 0.5 : 1 }}>{text}</pre>
      {aiError && <div className="notice err">{aiError}</div>}
      <div className="row">
        <a className="btn wa" href={href} target="_blank" rel="noreferrer">
          Open in WhatsApp{phone ? ` (+${phone})` : ""}
        </a>
        {ai && (
          <button type="button" className="btn secondary" onClick={writeWithAi} disabled={writing}>
            {writing ? "Writing…" : aiText[lang] ? "✦ Rewrite with AI" : "✦ Write with AI"}
          </button>
        )}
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
