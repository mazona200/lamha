"use client";

import { useEffect, useRef } from "react";
import { REST, type Pose, type Stage } from "./stage";

const TAU = Math.PI * 2;
type Key = [at: number, to: Partial<Pose>];

// How the coin moves through each scene. `at` is how far the scene has been
// scrolled (0..1); values not named carry over from the key before.
const KEYS: Record<string, Key[]> = {
  hero: [[0, { desk: 1, s: 0.205, glow: 1 }], [0.35, { desk: 1, s: 0.22 }], [1, { desk: 0, s: 0.25, rx: -0.5, ry: 0.5 }]],
  say: [[0, { s: 0.25, rx: -0.5, ry: 0.5, desk: 0 }], [0.5, { s: 0.255, rx: -0.3, ry: 0.42, glow: 0.85, spin: 1 }], [1, { s: 0.15, rx: 0, ry: TAU, y: 0.04, spin: 0 }]],
  dawn: [[0, { s: 0.15, ry: TAU, y: 0.04 }], [0.5, { s: 0.165, glow: 1, spin: 1 }], [1, { s: 0.15, spin: 0.5 }]],
  wear: [[0, { s: 0.15, rx: 0 }], [0.14, { s: 0.19, rx: -0.95, ry: TAU + 0.2, y: 0.06 }], [0.3, { ry: TAU + 0.6 }], [0.4, { s: 0, rx: -1.5 }]],
  split: [[0, { s: 0, x: 0.3, y: 0, rx: -0.3, ry: 6.9, heat: 0 }], [0.06, { s: 0.29 }], [0.3, { ry: 7.5, spin: 1 }], [0.38, { heat: 1, rx: -0.75 }], [0.6, { heat: 1, ry: 8.6 }], [0.67, { s: 0, heat: 0 }]],
  mark: [[0, { s: 0, x: 0, y: -0.2, rx: -1.2, ry: 4 * Math.PI, spin: 0 }], [0.3, { s: 0 }], [0.62, { s: 1.25, y: -0.75, rx: -1.22, glow: 0.7 }], [1, { s: 1.5, y: -0.8 }]],
  light: [[0, { s: 0 }], [1, { s: 0, y: 0.3, x: 0, rx: -1.15 }]],
  rows: [[0, { s: 0, y: 0.3, rx: -1.15, rz: -0.2, ry: 4 * Math.PI, glow: 1 }], [0.3, { s: 0 }], [0.42, { s: 0.17, y: 0 }], [0.85, { s: 0.17, ry: 6 * Math.PI, rz: 0.2 }], [1, { s: 0, y: 0.7 }]],
  panels: [[0, { s: 0 }], [1, { s: 0 }]],
  choose: [[0, { s: 0, x: 0, y: -0.75, rx: -1.12, ry: 6 * Math.PI, rz: 0 }], [0.3, { s: 0.16, y: -0.42 }], [0.85, { rz: 2.4, s: 0.16 }], [1, { s: 0, y: 0.2 }]],
  foot: [[0, { s: 0, rain: 0 }], [0.55, { rain: 1 }], [1, { rain: 1 }]],
};
const ORDER = Object.keys(REST) as (keyof Pose)[];
const ease = (t: number) => t * t * (3 - 2 * t);

// Runs the page: one 3D canvas behind everything, and --p (0..1) on each scene
// for the CSS to follow. The page scrolls normally; only the pictures ease.
export function Story({ mark, line, className = "", children }: { mark: string; line?: number[]; className?: string; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const plot = useRef(line ?? []);

  useEffect(() => {
    const el = root.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stage: Stage | null = null;
    let raf = 0;
    let gone = false;
    // The height of one screen. On phones the browser's bar slides away while
    // scrolling and innerHeight changes with it; the pinned scenes do not.
    const pin = el.querySelector<HTMLElement>(".pin");
    const tallness = () => pin?.offsetHeight || innerHeight;
    let vh = tallness(), wide = 0;
    let base = 0;
    let scenes: { el: HTMLElement; name: string; from: number; to: number; p: number }[] = [];
    let rows: { el: HTMLElement; mid: number }[] = [];
    let keys: { name: string; at: number; pose: Pose }[] = [];
    const rtl = document.documentElement.dir === "rtl";
    // Only these follow the whole page; setting it higher up would restyle everything.
    const trackers = [...el.querySelectorAll<HTMLElement>(".s-tab, .s-jumps")];
    let tall = 1;
    let day = [0, 0]; // where the light scene is, for the header's colour
    const shell = el.closest<HTMLElement>(".shell") ?? el;
    const inside = shell !== el; // the signed-in home, with its menu along the bottom
    let links: { el: HTMLElement; at: number }[] = [];

    const measure = () => {
      vh = tallness();
      base = el.getBoundingClientRect().top + scrollY;
      const top = (x: HTMLElement) => x.getBoundingClientRect().top + scrollY - base;
      scenes = [...el.querySelectorAll<HTMLElement>("[data-scene]")].map((s) => {
        const a = top(s);
        const flow = s.dataset.flow != null;
        return { el: s, name: s.dataset.scene!, from: flow ? a - vh : a, to: Math.max(a + s.offsetHeight - vh, flow ? a - vh + 1 : a + 1), p: -1 };
      });
      rows = [...el.querySelectorAll<HTMLElement>("[data-row]")].map((r) => { r.dataset.on ||= "0"; return { el: r, mid: top(r) + r.offsetHeight / 2 }; });
      const d = el.querySelector<HTMLElement>(".s-light");
      tall = Math.max(1, el.offsetHeight - vh);
      day = d ? [top(d), top(d) + d.offsetHeight] : [0, 0];
      links = [...el.querySelectorAll<HTMLAnchorElement>("[data-jump]")].map((a) => ({ el: a, at: scenes.find((s) => `#${s.el.id}` === a.getAttribute("href"))?.from ?? 0 }));
      let last: Pose = { ...REST };
      keys = scenes.flatMap((s) => (KEYS[s.name] ?? []).map(([at, to]) => ({ name: s.name, at: s.from + at * (s.to - s.from), pose: (last = { ...last, ...to }) })));
      stage?.size();
      if (wide !== innerWidth) { wide = innerWidth; cur = scrollY - base; }
    };

    let cur = 0, then = 0, slow = 0, bar = "";
    let stack = 1;
    const m = { x: 0, y: 0, tx: 0, ty: 0 };
    const pose: Pose = { ...REST };
    const frame = (time: number) => {
      raf = requestAnimationFrame(frame);
      const want = scrollY - base;
      // Same feel on 60 and 120 Hz screens.
      const dt = Math.min(250, time - (then || time - 16));
      then = time;
      cur += calm ? want - cur : (want - cur) * (1 - Math.exp(-dt / 55));
      // A slow computer gets a softer picture instead of a stuttering one.
      slow = dt > 21 && dt < 120 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 24) { slow = 0; stage?.soften(); }
      // Jumping to a far section goes straight there.
      if (Math.abs(want - cur) < 0.3 || Math.abs(want - cur) > vh * 2.5) cur = want;
      m.x += (m.tx - m.x) * 0.06;
      m.y += (m.ty - m.y) * 0.06;
      for (const s of scenes) {
        const p = Math.max(0, Math.min(1, (cur - s.from) / (s.to - s.from)));
        if (Math.abs(p - s.p) > 0.0004 || (p !== s.p && (p === 0 || p === 1))) { s.p = p; s.el.style.setProperty("--p", p.toFixed(4)); }
      }
      for (const r of rows) { const on = Math.abs(r.mid - want - vh / 2) < vh * 0.17; if (on !== (r.el.dataset.on === "1")) r.el.dataset.on = on ? "1" : "0"; }
      const lit = want + 36 >= day[0] && want + 36 < day[1];
      if (lit !== shell.hasAttribute("data-day")) shell.toggleAttribute("data-day", lit);
      let here = 0;
      links.forEach((l, i) => { if (want >= l.at - vh * 0.4) here = i; });
      links.forEach((l, i) => l.el.toggleAttribute("data-here", i === here));
      const far = Math.max(0, Math.min(1, want / tall)).toFixed(4);
      if (far !== bar) { bar = far; for (const t of trackers) t.style.setProperty("--s", far); }
      if (!stage || !keys.length || document.hidden) return;
      let i = keys.findIndex((k) => k.at > cur);
      if (i < 0) i = keys.length;
      const a = keys[Math.max(0, i - 1)], b = keys[Math.min(keys.length - 1, i)];
      const t = b.at > a.at ? ease(Math.max(0, Math.min(1, (cur - a.at) / (b.at - a.at)))) : 0;
      for (const k of ORDER) pose[k] = a.pose[k] + (b.pose[k] - a.pose[k]) * t;
      stack += (Number(el.querySelector<HTMLElement>("[data-stack]")?.dataset.stack ?? 1) - stack) * 0.1;
      const choosing = scenes.find((s) => s.name === "choose");
      pose.stack = choosing && choosing.p > 0 && choosing.p < 1 ? stack : 1;
      if (calm) pose.spin = 0;
      if (rtl) pose.x = -pose.x;
      // Narrow screens: the coin stays in the middle and never fills the width.
      if (wide < 760) { pose.x = 0; pose.y += 0.1 * pose.desk; if (pose.s < 1) pose.s = Math.min(pose.s, (wide / vh) * 0.36) * (1 - 0.13 * pose.desk); if (keys[Math.max(0, i - 1)].name === "split") { pose.s *= inside ? 0.7 : 0.84; pose.y += inside ? 0.12 : -0.04; } if (keys[Math.max(0, i - 1)].name === "rows") pose.s = 0; if (choosing && choosing.p > 0 && choosing.p < 0.9) { pose.s *= 0.68; pose.y = -0.16 - Math.max(0, 0.3 - choosing.p) * 2; if (inside) { pose.s *= 0.62; pose.x = rtl ? -0.56 : 0.56; } } }
      stage.draw(pose, calm ? 0 : time, m.x, m.y);
    };

    const move = (e: PointerEvent) => { if (e.pointerType === "mouse" && !calm) { m.tx = (e.clientX / innerWidth) * 2 - 1; m.ty = (e.clientY / innerHeight) * 2 - 1; } };
    measure();
    raf = requestAnimationFrame(frame);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    const resized = () => { if (innerWidth !== wide || tallness() !== vh) measure(); };
    addEventListener("resize", resized);
    addEventListener("pointermove", move, { passive: true });
    // No 3D on this device: the words and numbers still work on their own.
    let clear: ReturnType<typeof setTimeout> | undefined;
    // Taken away once faded: Safari colours its own bars from it.
    const ready = () => { el.dataset.ready = "1"; clear ??= setTimeout(() => { const d = el.querySelector<HTMLElement>(".story-load"); if (d) d.style.display = "none"; }, 1000); };
    // The drawing plays once per visit; after that the page opens as soon as it can.
    let seen = false;
    try { seen = sessionStorage.getItem("drawn") === "1"; sessionStorage.setItem("drawn", "1"); } catch {}
    const late = setTimeout(ready, seen ? 1500 : 4000);
    Promise.all([import("three"), import("./stage"), new Promise((r) => setTimeout(r, calm || seen ? 0 : 900))])
      .then(async ([T, s]) => {
        if (gone) return;
        const made = await s.createStage(T, canvas.current!, { mark, line: plot.current, small: innerWidth < 760 });
        if (gone) return made.dispose();
        made.warm();
        stage = made;
        measure();
      })
      .catch(() => { el.dataset.flat = "1"; })
      .finally(() => { clearTimeout(late); if (!gone) ready(); });
    return () => {
      gone = true;
      shell.removeAttribute("data-day");
      clearTimeout(late);
      cancelAnimationFrame(raf);
      watch.disconnect();
      removeEventListener("resize", resized);
      clearTimeout(clear);
      removeEventListener("pointermove", move);
      stage?.dispose();
    };
  }, [mark]);

  return (
    <div className={`story ${className}`.trim()} ref={root}>
      <canvas ref={canvas} className="story-3d" aria-hidden />
      <div className="story-load" aria-hidden><Draft /></div>
      {children}
    </div>
  );
}

// The coin as a construction drawing: guides, dashed circles, handles.
export function Draft({ part }: { part?: number }) {
  const h = [[0, -60], [60, 0], [0, 60], [-60, 0]];
  return (
    <svg className="draft" viewBox="-300 -200 600 400" fill="none" aria-hidden>
      <g className="draft-guide">{[-60, -46, 46, 60].map((v) => <path key={v} d={`M${v} -200V200M-300 ${v}H300`} />)}</g>
      <circle r="60" pathLength={1} className="draft-line" /><circle r="46" pathLength={1} className="draft-line" />
      {part != null && <circle r="53" pathLength={1} className="draft-part" transform="rotate(-90)" style={{ "--part": Math.min(1, Math.max(0, part)) } as React.CSSProperties} />}
      <g className="draft-pts">
        {h.map(([x, y]) => <g key={`${x}${y}`}><path d={x ? `M${x} -33V33` : `M-33 ${y}H33`} /><rect x={x - 3.4} y={y - 3.4} width="6.8" height="6.8" /><circle cx={x || -33} cy={x ? -33 : y} r="3" /><circle cx={x || 33} cy={x ? 33 : y} r="3" /></g>)}
      </g>
    </svg>
  );
}
