"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart } from "ai";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n/client";

const TOOL_LABEL: Record<string, string> = {
  listClients: "Checking clients",
  getMetrics: "Pulling the numbers",
  getBreakdown: "Breaking it down",
  getDaily: "Reading the daily trend",
  getContext: "Checking calendar, notes & budgets",
};

// Minimal, safe rendering of the analyst's replies: **bold**, bullet lines, line breaks.
function Rich({ text }: { text: string }) {
  const lines = text.split("\n");
  const inline = (s: string, k: number) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <b key={`${k}-${i}`}>{p.slice(2, -2)}</b> : <span key={`${k}-${i}`}>{p}</span>));
  return (
    <>
      {lines.map((l, i) => {
        const bullet = /^\s*[-•*]\s+/.test(l);
        if (!l.trim()) return <div key={i} style={{ height: 6 }} />;
        return bullet ? (
          <div key={i} className="ai-bullet">{inline(l.replace(/^\s*[-•*]\s+/, ""), i)}</div>
        ) : (
          <p key={i}>{inline(l, i)}</p>
        );
      })}
    </>
  );
}

export function AnalystPanel({ isClient, clientNames }: { isClient: boolean; clientNames: Record<string, string> }) {
  const t = useT();
  const lang = useLang();
  const path = usePathname();
  const slug = path.match(/^\/app\/clients\/([^/]+)/)?.[1];
  const clientName = slug ? clientNames[slug] : undefined;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/analyst" }), []);
  const { messages, sendMessage, status, error, stop, setMessages, clearError } = useChat({ transport });
  const end = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);
  // The desktop header has its own button for this panel.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("open-analyst", show);
    return () => window.removeEventListener("open-analyst", show);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ask = (text: string) => {
    if (!text.trim() || busy) return;
    clearError();
    sendMessage({ text }, { body: { clientSlug: slug } });
    setInput("");
  };

  // The last suggestion is in the other language, to show the analyst speaks both.
  const ar = lang === "ar";
  const suggestions = clientName
    ? [
        t("How is {name} doing this month?", { name: clientName }),
        t("What changed for {name} vs last month?", { name: clientName }),
        t("Which {name} campaign should get more budget?", { name: clientName }),
        ar ? `Summarise ${clientName}’s performance over the last 30 days` : `لخّص أداء ${clientName} في آخر 30 يوم`,
      ]
    : isClient
      ? [t("How did we do last week?"), t("What should we improve?"), ar ? "Summarise performance over the last 30 days" : "لخّص الأداء في آخر 30 يوم"]
      : [t("Which clients need attention this week?"), t("Whose cost per result got worse this month?"), t("Where did spend grow the most vs last month?"), ar ? "Which campaign performed best in the last 30 days?" : "ما هي أفضل حملة أداءً في آخر 30 يوم؟"];

  return (
    <>
      <button type="button" className="ai-fab" onClick={() => setOpen(true)} aria-label={t("Ask the AI analyst")} aria-expanded={open}>
        <span aria-hidden>✦</span> {t("Ask AI")}
      </button>
      {open && <div className="ai-scrim" onClick={() => setOpen(false)} />}
      <aside className={`ai-panel${open ? " open" : ""}`} aria-label={t("AI analyst")} aria-hidden={!open}>
        <header className="ai-head">
          <div>
            <b>✦ {t("AI analyst")}</b>
            <div className="small subtle">{clientName ? t("About {name}", { name: clientName }) : isClient ? t("About your account") : t("About all clients")} · {t("English or العربية")}</div>
          </div>
          <div className="row" style={{ gap: 4 }}>
            {messages.length > 0 && (
              <button type="button" className="btn ghost sm" onClick={() => setMessages([])}>{t("New chat")}</button>
            )}
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t("Close")}>✕</button>
          </div>
        </header>

        <div className="ai-body">
          {messages.length === 0 && (
            <div className="ai-empty">
              <p className="muted">{t("Ask anything about your ad performance. Answers use your live numbers.")}</p>
              <div className="ai-suggest">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => ask(s)} dir="auto">{s}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`ai-msg ${m.role}`} dir="auto">
              {m.parts.map((p, i) => {
                if (p.type === "text") return m.role === "user" ? <p key={i}>{p.text}</p> : <Rich key={i} text={p.text} />;
                if (isToolUIPart(p)) {
                  const name = p.type.replace(/^tool-/, "");
                  const done = p.state === "output-available" || p.state === "output-error";
                  return (
                    <div key={i} className={`ai-tool${done ? " done" : ""}`}>
                      {done ? "✓" : "…"} {TOOL_LABEL[name] ? t(TOOL_LABEL[name]) : name}
                    </div>
                  );
                }
                return null;
              })}
            </div>
          ))}
          {status === "submitted" && <div className="ai-msg assistant"><div className="ai-tool">… {t("Thinking")}</div></div>}
          {error && (
            <div className="notice err" role="alert">
              {/limit/i.test(error.message)
                ? t("You’ve reached the hourly limit for AI questions.")
                : /AI_NOT_ENABLED/.test(error.message)
                  ? t("The AI analyst isn’t switched on yet for this workspace.")
                  : /AI_BUSY/.test(error.message)
                    ? t("The AI is busy right now — try again in a minute.")
                    : t("The AI analyst couldn’t answer just now. Please try again.")}
            </div>
          )}
          <div ref={end} />
        </div>

        <form
          className="ai-input"
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
        >
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("Ask about spend, results, clients…")} dir="auto" aria-label={t("Your question")} />
          {busy ? (
            <button type="button" className="btn secondary" onClick={() => stop()}>{t("Stop")}</button>
          ) : (
            <button type="submit" className="btn" disabled={!input.trim()}>{t("Ask")}</button>
          )}
        </form>
      </aside>
    </>
  );
}
