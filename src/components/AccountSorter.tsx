"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { moveAccounts } from "@/app/app/actions";
import type { Source } from "@/lib/db/schema";
import { useT } from "@/lib/i18n/client";
import { SOURCE_LABEL, SourceIcon } from "@/lib/sources";

type Account = { id: string; name: string; platform: Source; externalId: string; currency: string; clientId: number | null; error: string | null; live: boolean };
type Drag = { ids: string[]; from: DOMRect[]; x: number; y: number };

const Tick = () => <span className="sort-tick" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="m6 12.5 4 4 8-9" /></svg></span>;
const Folder = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden><path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>;
const TILT = [0, -7, 5, -3];

// Ad accounts as cards, clients as folders. Pick any number of cards and drag
// one: they all lift into a stack that shows how many are moving. On a phone or
// with the keyboard, pick the cards and then choose the folder.
export function AccountSorter({ accounts, clients }: { accounts: Account[]; clients: { id: number; name: string }[] }) {
  const t = useT();
  const [at, setAt] = useState<Record<string, number | null>>({}); // moved here, before the server answers
  const [sel, setSel] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [loose, setLoose] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [got, setGot] = useState<{ key: string; n: number } | null>(null);
  const [note, setNote] = useState<{ text: string; undo?: { id: string; clientId: number | null }[]; bad?: boolean } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; x: number; y: number } | null>(null);
  const dragged = useRef(false);
  useEffect(() => setAt({}), [accounts]);
  useEffect(() => {
    if (!got) return;
    const id = setTimeout(() => setGot(null), 2200);
    return () => clearTimeout(id);
  }, [got]);

  const where = (a: Account) => (a.id in at ? at[a.id] : a.clientId);
  const names = useMemo(() => new Map(clients.map((c) => [c.id, c.name])), [clients]);
  const needle = q.trim().toLowerCase();
  const shown = accounts.filter((a) => (!loose || where(a) == null) && (!needle || `${a.name} ${a.externalId} ${names.get(where(a) ?? -1) ?? ""}`.toLowerCase().includes(needle)));
  const open = accounts.filter((a) => where(a) == null).length;
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const send = async (moves: { id: string; clientId: number | null }[], undo?: { id: string; clientId: number | null }[], text = "") => {
    const before = at;
    setAt((m) => ({ ...m, ...Object.fromEntries(moves.map((x) => [x.id, x.clientId])) }));
    const r = await moveAccounts(moves).catch(() => ({ ok: false, message: t("That didn’t save. Try again.") }));
    if (r.ok) setNote(text ? { text, undo } : null);
    else { setAt(before); setNote({ text: r.message, bad: true }); }
  };
  const drop = (ids: string[], clientId: number | null) => {
    const list = ids.map((id) => byId.get(id)!).filter((a) => a && where(a) !== clientId);
    setSel([]);
    if (!list.length) return;
    setGot({ key: String(clientId), n: list.length });
    const name = clientId == null ? t("No client") : names.get(clientId) ?? "";
    send(list.map((a) => ({ id: a.id, clientId })), list.map((a) => ({ id: a.id, clientId: where(a) })), list.length === 1 ? t("Moved 1 account to {name}.", { name }) : t("Moved {n} accounts to {name}.", { n: list.length, name }));
  };

  // Always the latest drop handler, without re-binding the window listeners.
  const latest = useRef({ drop, sel });
  latest.current = { drop, sel };
  useEffect(() => {
    let cur: Drag | null = null;
    let target: HTMLElement | null = null;
    const end = () => { cur = null; target = null; press.current = null; setDrag(null); setOver(null); document.body.style.cursor = ""; };
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!cur) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
        const s = latest.current.sel;
        const ids = s.includes(p.id) ? [p.id, ...s.filter((x) => x !== p.id)] : [p.id];
        const rect = (id: string) => root.current?.querySelector(`[data-account="${CSS.escape(id)}"]`)?.getBoundingClientRect();
        cur = { ids, from: ids.slice(0, 4).map((id) => rect(id) ?? rect(p.id)!), x: e.clientX, y: e.clientY };
        dragged.current = true;
        document.body.style.cursor = "grabbing";
        setDrag(cur);
      }
      if (stack.current) stack.current.style.transform = `translate(${e.clientX - 60}px, ${e.clientY - 40}px)`;
      target = (document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-folder]") as HTMLElement | null) ?? null;
      setOver(target?.dataset.folder ?? null);
    };
    const up = () => {
      if (!cur) { press.current = null; return; }
      const { ids } = cur;
      const key = target?.dataset.folder;
      const box = target?.getBoundingClientRect();
      const el = stack.current;
      press.current = null;
      const finish = () => { end(); if (key != null) latest.current.drop(ids, key === "null" ? null : Number(key)); setTimeout(() => (dragged.current = false)); };
      if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
      // Into the folder, or fade out where it was let go.
      const a = el.animate(box ? [{ transform: el.style.transform }, { transform: `translate(${box.left + 10}px, ${box.top + box.height / 2 - 10}px) scale(0.12)`, opacity: 0.2 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: box ? 220 : 140, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" });
      a.onfinish = finish;
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && cur) end(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", end); window.removeEventListener("keydown", key); document.body.style.cursor = ""; };
  }, []);

  // Each card flies from its place in the grid into the stack.
  useLayoutEffect(() => {
    const el = stack.current;
    if (!drag || !el) return;
    el.style.transform = `translate(${drag.x - 60}px, ${drag.y - 40}px)`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.querySelectorAll<HTMLElement>(".sort-card").forEach((c) => {
      const i = Number(c.dataset.i);
      const r = drag.from[i];
      c.animate([{ transform: `translate(${r.left - drag.x + 60}px, ${r.top - drag.y + 40}px)` }, { transform: c.style.transform }], { duration: 280, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    });
  }, [drag]);

  const face = (a: Account) => {
    const c = where(a);
    return (
      <>
        <span className="top"><SourceIcon s={a.platform} size={17} /><b><bdi>{a.name}</bdi></b><Tick /></span>
        <span className="foot">
          <span className={c == null ? "need" : "who"}>{c == null ? t("Needs a client") : <bdi>{names.get(c)}</bdi>}</span>
          <span title={a.externalId}>{t(SOURCE_LABEL[a.platform])}, {a.currency}, {a.externalId}</span>
          {a.error ? <span className="err" title={a.error}>{t("Error")}: {a.error}</span> : !a.live && <span>{t("Waiting for its first numbers")}</span>}
        </span>
      </>
    );
  };
  const folder = (id: number | null, name: string) => {
    const k = String(id);
    const n = accounts.filter((a) => where(a) === id).length;
    return (
      <button key={k} type="button" className="sort-folder" data-folder={k} data-over={over === k || undefined} data-got={got?.key === k || undefined} disabled={!sel.length && !drag} onClick={() => drop(sel, id)} aria-label={sel.length ? t("Move {n} to {name}", { n: sel.length, name }) : name}>
        <Folder /><bdi>{name}</bdi><small className="num">{got?.key === k ? t("{n} added", { n: got.n }) : n}</small>
      </button>
    );
  };

  return (
    <div className="sort" ref={root}>
      <div className="sort-bar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Find an account")} aria-label={t("Find an account")} />
        <button type="button" className="chip-toggle" aria-pressed={loose} onClick={() => setLoose(!loose)}>{t("Needs a client")} <span className="num">{open}</span></button>
        {note && <span role="status" className={`small ${note.bad ? "live-note" : "muted"}`}>{note.text} {note.undo && <button type="button" className="btn ghost sm" onClick={() => { const u = note.undo!; setNote(null); send(u); }}>{t("Undo")}</button>}</span>}
        {sel.length > 0 ? <><output>{t("{n} selected", { n: sel.length })}</output><button type="button" className="btn ghost sm" onClick={() => setSel([])}>{t("Clear")}</button></> : <span className="small muted" style={{ marginInlineStart: "auto" }}>{t("Pick accounts, then drag them to a client.")}</span>}
      </div>
      <div className="sort-grid">
        {shown.map((a) => (
          <button key={a.id} type="button" className="sort-card" data-account={a.id} data-away={drag?.ids.includes(a.id) || undefined} aria-pressed={sel.includes(a.id)}
            onPointerDown={(e) => { if (e.button === 0 && e.pointerType !== "touch") press.current = { id: a.id, x: e.clientX, y: e.clientY }; }}
            onDragStart={(e) => e.preventDefault()}
            onClick={() => { if (dragged.current) { dragged.current = false; return; } toggle(a.id); }}>
            {face(a)}
          </button>
        ))}
        {!shown.length && <p className="muted">{needle ? t("No account matches that.") : t("Every account has a client.")}</p>}
      </div>
      <div className="sort-side">
        {clients.map((c) => folder(c.id, c.name))}
        {folder(null, t("No client"))}
      </div>
      {drag && (
        <div className="sort-stack" ref={stack} aria-hidden>
          {drag.ids.slice(0, 4).map((id, i) => ({ id, i })).reverse().map(({ id, i }) => <div key={id} className="sort-card" data-i={i} aria-pressed="true" style={{ transform: `translate(${-i * 7}px, ${-i * 9}px) rotate(${TILT[i]}deg)`, zIndex: 4 - i }}>{face(byId.get(id)!)}</div>)}
          {drag.ids.length > 1 && <em>{drag.ids.length}</em>}
        </div>
      )}
    </div>
  );
}
