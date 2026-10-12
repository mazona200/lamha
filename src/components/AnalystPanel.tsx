"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart } from "ai";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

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

  const suggestions = clientName
    ? [`How is ${clientName} doing this month?`, `What changed for ${clientName} vs last month?`, `Which ${clientName} campaign should get more budget?`, `لخّص أداء ${clientName} في آخر 30 يوم`]
    : isClient
      ? ["How did we do last week?", "What should we improve?", "لخّص الأداء في آخر 30 يوم"]
      : ["Which clients need attention this week?", "Whose cost per result got worse this month?", "Where did spend grow the most vs last month?", "ما هي أفضل حملة أداءً في آخر 30 يوم؟"];

  return (
    <>
      <button type="button" className="ai-fab" onClick={() => setOpen(true)} aria-label="Ask the AI analyst" aria-expanded={open}>
        <span aria-hidden>✦</span> Ask AI
      </button>
      {open && <div className="ai-scrim" onClick={() => setOpen(false)} />}
      <aside className={`ai-panel${open ? " open" : ""}`} aria-label="AI analyst" aria-hidden={!open}>
        <header className="ai-head">
          <div>
            <b>✦ AI analyst</b>
            <div className="small subtle">{clientName ? `About ${clientName}` : isClient ? "About your account" : "About all clients"} · English or العربية</div>
          </div>
          <div className="row" style={{ gap: 4 }}>
            {messages.length > 0 && (
              <button type="button" className="btn ghost sm" onClick={() => setMessages([])}>New chat</button>
            )}
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </div>
        </header>

        <div className="ai-body">
          {messages.length === 0 && (
            <div className="ai-empty">
              <p className="muted">Ask anything about your ad performance. Answers use your live numbers.</p>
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
                      {done ? "✓" : "…"} {TOOL_LABEL[name] ?? name}
                    </div>
                  );
                }
                return null;
              })}
            </div>
          ))}
          {status === "submitted" && <div className="ai-msg assistant"><div className="ai-tool">… Thinking</div></div>}
          {error && (
            <div className="notice err" role="alert">
              {/limit/i.test(error.message)
                ? "You’ve reached the hourly limit for AI questions."
                : /AI_NOT_ENABLED/.test(error.message)
                  ? "The AI analyst isn’t switched on yet for this workspace."
                  : /AI_BUSY/.test(error.message)
                    ? "The AI is busy right now — try again in a minute."
                    : "The AI analyst couldn’t answer just now. Please try again."}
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
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about spend, results, clients…" dir="auto" aria-label="Your question" />
          {busy ? (
            <button type="button" className="btn secondary" onClick={() => stop()}>Stop</button>
          ) : (
            <button type="submit" className="btn" disabled={!input.trim()}>Ask</button>
          )}
        </form>
      </aside>
    </>
  );
}
