"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FlowData } from "@/lib/flow";
import { count, money, safeDiv } from "@/lib/format";
import { useDateLocale, useLang, useT } from "@/lib/i18n/client";

// Metals: champagne, bronze, silver, graphite, sand, copper, slate; each with the text colour that reads on it.
const COLORS = ["#e5cf9b", "#a8693a", "#cfd0d4", "#55565d", "#b9a07a", "#d99c6c", "#8b98a6"];
const INKS = ["#1a1710", "#ffffff", "#1a1710", "#ffffff", "#1a1710", "#1a1710", "#14181c"];
// Lighter or darker by k (-1 to 1), for the satin sheen along a ribbon.
const shade = (hex: string, k: number) => `rgb(${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); }).join(",")})`;
const RESULTS = ["Purchases", "Leads", "Conversations", "Other results", "No results"];
const R = RESULTS.length;
const SPEED = 420;

type Link_ = { x0: number; x1: number; a: number; b: number; h: number; n: number };
type Dot = { l: number; t: number; o: number; s: number };

const sum = (a: ArrayLike<number>) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i]; return t; };

// Spend per source×node and spend share per node×result, for one day or the whole period.
function slice(data: FlowData, day: number | null) {
  const S = data.sources.length;
  const N = data.nodes.length;
  const inn = new Float64Array(S * N);
  const kinds = new Float64Array(N * 4);
  const res = new Float64Array(N);
  for (const [d, s, n, spend, results, p, l, m, o] of data.cells) {
    if (day != null && d !== day) continue;
    inn[s * N + n] += Math.max(0, spend);
    res[n] += results;
    [p, l, m, o].forEach((v, i) => (kinds[n * 4 + i] += v));
  }
  const out = new Float64Array(N * R);
  for (let n = 0; n < N; n++) {
    let spend = 0;
    for (let s = 0; s < S; s++) spend += inn[s * N + n];
    const k = sum(kinds.subarray(n * 4, n * 4 + 4));
    if (k > 0) for (let i = 0; i < 4; i++) out[n * R + i] = (spend * kinds[n * 4 + i]) / k;
    else out[n * R + 4] = spend;
  }
  return { inn, out, res, kinds, total: sum(inn), results: sum(res) };
}

export function FlowStage({ data, currency, title, children }: { data: FlowData; currency: string; title: string; children?: React.ReactNode }) {
  const t = useT();
  const locale = useDateLocale();
  const rtl = useLang() === "ar";
  const S = data.sources.length;
  const N = data.nodes.length;
  const last = data.days.length - 1;
  const [day, setDay] = useState<number | null>(null); // null: the whole period
  const [focus, setFocus] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const now = useMemo(() => slice(data, day), [data, day]);
  const perDay = useMemo(() => {
    const a = new Array<number>(data.days.length).fill(0);
    for (const c of data.cells) a[c[0]] += Math.max(0, c[3]);
    return a;
  }, [data]);
  const peak = Math.max(1, ...perDay);
  const f = focus != null && focus < N ? focus : null;
  const spendOf = (n: number) => { let v = 0; for (let s = 0; s < S; s++) v += now.inn[s * N + n]; return v; };

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setDay((d) => {
      if (d != null && d >= last) { setPlaying(false); return d; }
      return d == null ? 0 : d + 1;
    }), SPEED);
    return () => clearInterval(id);
  }, [playing, last]);

  // Everything the draw loop reads, without restarting it on each render.
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ now, f, max: 1 });
  live.current = { now, f, max: day == null ? now.total : peak };

  useEffect(() => {
    const el = box.current!;
    const cv = canvas.current!;
    const g = cv.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lab = (k: string) => el.querySelector<HTMLElement>(`[data-lab="${k}"]`);
    const labs = { s: data.sources.map((_, i) => lab(`s${i}`)), n: data.nodes.map((_, i) => lab(`n${i}`)), r: RESULTS.map((_, i) => lab(`r${i}`)) };
    let W = 0;
    let satin: CanvasGradient[] = [];
    let H = 0;
    let raf = 0;
    let seen = true;
    let grow = calm ? 1 : 0;
    const inn = Float64Array.from(live.current.now.inn);
    const out = Float64Array.from(live.current.now.out);
    let max = live.current.max;
    const dim = new Float64Array(N).fill(1);
    const dots: Dot[] = calm ? [] : Array.from({ length: 170 }, () => ({ l: Math.random(), t: Math.random(), o: Math.random(), s: 0.002 + Math.random() * 0.004 }));

    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      // Not getBoundingClientRect: the page's entrance animation scales it.
      W = el.clientWidth;
      H = el.clientHeight;
      cv.width = Math.round(W * d);
      cv.height = Math.round(H * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      satin = COLORS.map((c, i) => {
        const l = g.createLinearGradient(0, 0, W, H * 0.35);
        const o = (i % 3) * 0.05;
        [[0, -0.12], [0.16 + o, 0.2], [0.34 + o, -0.1], [0.5, 0.04], [0.68 + o, -0.12], [0.82 + o, 0.2], [1, -0.06]].forEach(([at, k]) => l.addColorStop(at, shade(c, k)));
        return l;
      });
    };
    // Stacked columns, centred; every visible node gets room for its label.
    const column = (vals: number[], sc: number, gap: number, minH: number) => {
      const hs = vals.map((v) => (v > 0 ? Math.max(v * sc, 2) : 0));
      const slots = hs.map((h) => (h > 0 ? Math.max(h, minH) : 0));
      const shown = slots.filter(Boolean).length;
      let y = (H - (sum(slots) + gap * Math.max(0, shown - 1))) / 2;
      return hs.map((h, i) => {
        const top = y + (slots[i] - h) / 2;
        if (h) y += slots[i] + gap;
        return { y: top, h };
      });
    };
    const ribbon = (l: Link_, color: CanvasGradient, alpha: number) => {
      const x1 = l.x0 + (l.x1 - l.x0) * grow;
      const m = (l.x0 + l.x1) / 2;
      g.save();
      g.beginPath();
      g.rect(l.x0, 0, x1 - l.x0, H);
      g.clip();
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(l.x0, l.a);
      g.bezierCurveTo(m, l.a, m, l.b, l.x1, l.b);
      g.lineTo(l.x1, l.b + l.h);
      g.bezierCurveTo(m, l.b + l.h, m, l.a + l.h, l.x0, l.a + l.h);
      g.fill();
      g.restore();
    };
    const put = (e: HTMLElement | null, x: number, y: number, on: boolean, o = 1, end = false) => {
      if (!e) return;
      e.style[end ? "insetInlineEnd" : "insetInlineStart"] = `${x}px`;
      e.style.top = `${y}px`;
      e.style.opacity = on ? String(o) : "0";
      e.style.visibility = on ? "visible" : "hidden";
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!seen || !W || !H) return;
      const { now: goal, f: pick, max: top } = live.current;
      const k = calm ? 1 : 0.12;
      for (let i = 0; i < inn.length; i++) inn[i] += (goal.inn[i] - inn[i]) * k;
      for (let i = 0; i < out.length; i++) out[i] += (goal.out[i] - out[i]) * k;
      max += (top - max) * k;
      for (let i = 0; i < N; i++) dim[i] += ((pick == null || pick === i ? 1 : 0.13) - dim[i]) * k;
      grow = Math.min(1, grow + 0.022);

      const small = W < 640;
      const gap = small ? 10 : 18;
      const minH = small ? 30 : 38;
      const X = [0, W * (small ? 0.4 : 0.45), W];
      const side = small ? 10 : 20;
      const eps = max * 0.0004;
      const sv = data.sources.map((_, s) => { let v = 0; for (let n = 0; n < N; n++) v += inn[s * N + n]; return v > eps ? v : 0; });
      const nv = data.nodes.map((_, n) => { let v = 0; for (let s = 0; s < S; s++) v += inn[s * N + n]; return v > eps ? v : 0; });
      const rv = RESULTS.map((_, r) => { let v = 0; for (let n = 0; n < N; n++) v += out[n * R + r]; return v > eps ? v : 0; });
      const sc = Math.max(40, H - 24 - gap * (N - 1) - Math.min(H * 0.3, minH * N * 0.5)) / Math.max(max, 1);
      const cs = column(sv, sc, gap * 2.4, minH);
      const cn = column(nv, sc, gap, minH);
      const cr = column(rv, sc, gap * 2, minH);

      const links: Link_[] = [];
      const so = cs.map((c) => c.y);
      const ro = cr.map((c) => c.y);
      for (let n = 0; n < N; n++) {
        let a = cn[n].y;
        for (let s = 0; s < S; s++) {
          const h = inn[s * N + n] * sc;
          if (h > 0.4) { links.push({ x0: X[0], x1: X[1], a: so[s], b: a, h, n }); a += h; }
          so[s] += h;
        }
        a = cn[n].y;
        for (let r = 0; r < R; r++) {
          const h = out[n * R + r] * sc;
          if (h > 0.4) { links.push({ x0: X[1], x1: X[2], a, b: ro[r], h, n }); a += h; }
          ro[r] += h;
        }
      }

      g.clearRect(0, 0, W, H);
      g.save();
      if (rtl) { g.translate(W, 0); g.scale(-1, 1); }
      for (const l of links) ribbon(l, satin[l.n % satin.length], dim[l.n]);
      if (links.length && grow > 0.95) {
        for (const q of dots) {
          q.t += q.s;
          if (q.t > 1) { q.t = 0; q.l = Math.random(); q.o = Math.random(); }
          const l = links[Math.min(links.length - 1, Math.floor(q.l * links.length))];
          const u = 1 - q.t;
          const m = (l.x0 + l.x1) / 2;
          const ease = 3 * u * q.t * q.t + q.t ** 3;
          g.fillStyle = INKS[l.n % INKS.length];
          g.globalAlpha = 0.55 * dim[l.n] * Math.min(1, q.t * 8, u * 8);
          g.beginPath();
          g.arc(u ** 3 * l.x0 + 3 * u * q.t * m + q.t ** 3 * l.x1, l.a + (l.b - l.a) * ease + (0.1 + q.o * 0.8) * l.h, small ? 1.3 : 1.7, 0, 7);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      g.restore();
      g.globalAlpha = 1;

      cs.forEach((c, i) => put(labs.s[i], side, c.y + c.h / 2, c.h > 0));
      cn.forEach((c, i) => {
        put(labs.n[i], X[1], c.y + c.h / 2, c.h > 0, dim[i] < 0.5 ? 0.4 : 1);
        labs.n[i]?.toggleAttribute("data-thin", c.h < 72); // text taller than its stream gets its own ground
      });
      cr.forEach((c, i) => put(labs.r[i], side, c.y + c.h / 2, c.h > 0, 1, true));
    };

    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(el);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [data, N, S, rtl]);

  const dayLabel = (i: number) => new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${data.days[i]}T00:00:00Z`));
  const short = (i: number) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${data.days[i]}T00:00:00Z`));
  const whole = data.current ? t("Last {n} days", { n: data.days.length }) : t("{from} to {to}, the latest with spend", { from: short(0), to: short(last) });
  const when = day == null ? whole : day === last && data.current ? `${dayLabel(day)} (${t("so far")})` : dayLabel(day);
  const unit = data.by === "client" ? "{n} clients" : "{n} campaigns";
  const active = data.nodes.filter((_, n) => spendOf(n) > 0).length;
  const picked = f == null ? null : { node: data.nodes[f], spend: spendOf(f), res: now.res[f], color: COLORS[f % COLORS.length] };

  return (
    <section className="flow" aria-label={title}>
      <header className="flow-head">
        <div>
          <h1>{title}</h1>
          <div className="flow-total num" aria-live={playing ? "off" : "polite"}>{money(now.total, currency)}</div>
          <p>
            <b>{when}</b>
            <span>{t("{n} results", { n: count(now.results) })}</span>
            <span>{t(unit, { n: active })}</span>
          </p>
        </div>
        {picked ? (
          <aside className="flow-card" style={{ "--c": picked.color } as React.CSSProperties} aria-live="polite">
            <h2>{picked.node.name}</h2>
            <dl>
              <dt>{t("Spent")}</dt><dd className="num">{money(picked.spend, currency)}</dd>
              <dt>{t("Results")}</dt><dd className="num">{count(picked.res)}</dd>
              <dt>{t("Cost per result")}</dt><dd className="num">{picked.res > 0 ? money(safeDiv(picked.spend, picked.res), currency) : "–"}</dd>
            </dl>
            <div className="row">
              {picked.node.href && <Link href={picked.node.href} className="btn sm">{t("Open")}</Link>}
              <button type="button" className="btn ghost sm" onClick={() => setFocus(null)}>{t("Show everyone")}</button>
            </div>
          </aside>
        ) : <div className="flow-actions">{children}</div>}
      </header>

      <div className="flow-box" ref={box}>
        <canvas ref={canvas} aria-hidden />
        {data.sources.map((s, i) => {
          let v = 0;
          for (let n = 0; n < N; n++) v += now.inn[i * N + n];
          return <div key={s} className="flow-lab" data-lab={`s${i}`}><b>{t(s)}</b><span className="num">{money(v, currency, { compact: true })}</span></div>;
        })}
        {data.nodes.map((n, i) => (
          <button key={n.id} type="button" className="flow-lab pick" data-lab={`n${i}`} style={{ "--c": COLORS[i % COLORS.length], "--i": INKS[i % INKS.length] } as React.CSSProperties} aria-pressed={f === i} onClick={() => setFocus(f === i ? null : i)}>
            <b><bdi>{n.name}</bdi></b><span className="num">{money(spendOf(i), currency, { compact: true })}</span>
          </button>
        ))}
        {RESULTS.map((r, i) => {
          let v = 0;
          for (let n = 0; n < N; n++) v += i < 4 ? now.kinds[n * 4 + i] : now.out[n * R + 4];
          return <div key={r} className="flow-lab" data-lab={`r${i}`}><b>{t(r)}</b><span className="num">{i < 4 ? count(v) : money(v, currency, { compact: true })}</span></div>;
        })}
        {now.total <= 0 && <p className="flow-none">{t("Nothing was spent on this day.")}</p>}
      </div>

      <footer className="flow-time">
        <button type="button" className="flow-play" onClick={() => { if (!playing && (day == null || day >= last)) setDay(0); setPlaying(!playing); }} aria-label={t(playing ? "Pause" : "Play day by day")}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>{playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5l11 7-11 7z" />}</svg>
        </button>
        <div className="flow-days">
          {perDay.map((v, i) => <i key={data.days[i]} style={{ height: `${v > 0 ? Math.max(6, (v / peak) * 100) : 3}%` }} data-on={day == null || i === day || undefined} />)}
          <input type="range" min={0} max={last} value={day ?? last} aria-label={t("Day")} aria-valuetext={when}
            onPointerDown={(e) => { setPlaying(false); const r = e.currentTarget.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; setDay(Math.max(0, Math.min(last, Math.floor((rtl ? 1 - x : x) * (last + 1))))); }}
            onChange={(e) => { setPlaying(false); setDay(Number(e.target.value)); }} />
        </div>
        <button type="button" className="btn secondary sm" aria-pressed={day == null} onClick={() => { setPlaying(false); setDay(null); }}>{t("Whole period")}</button>
      </footer>
    </section>
  );
}
