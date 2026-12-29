"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { saveBudgets } from "@/app/app/actions";
import { IconMixer, IconSearch } from "@/components/icons";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Select } from "@/components/Select";
import { change, count, money, safeDiv } from "@/lib/format";
import type { HomeData } from "@/lib/home";
import { dateLocale } from "@/lib/i18n";
import { useLang, useT } from "@/lib/i18n/client";
import { SOURCE_LABEL } from "@/lib/sources";
import { Donut, Roll, Success, Wave } from "./bits";

const GREEN = "#80e080";
const LIME = "#e8fb84";
const MIST = "#d3e3e8";
const SHARE = [GREEN, LIME, MIST, "#2c6a45", "#b7c0f3", "#a7d8c0", "#8fa39b", "#f0c9a6", "#c9c9c9"];

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const initials = (s: string) => s.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w[0] ?? "")).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
const PERIODS = ["7", "30", "90"];

export function HomeBoard({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const lang = useLang();
  const day = (iso: string) => new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  return (
    <div className="home">
      {!data.current && <p className="home-note">{t("No spend in the last 30 days. These numbers end on {day}, the last day with spend.", { day: day(data.to) })}</p>}
      <PlanCard data={data} currency={currency} />
      <Kpi data={data} currency={currency} of="spend" />
      <Kpi data={data} currency={currency} of="results" />
      <section className="tile promo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/site/orb.webp" alt="" width={420} height={420} />
        <h2>{t("Today’s briefing")}</h2>
        <p>{data.brief.title}{data.brief.more > 0 && <> {t(data.brief.more === 1 ? "One more thing to see." : "{n} more things to see.", { n: data.brief.more })}</>}</p>
        <Link href="/app/briefing" className="btn white">{t("Open briefing")}</Link>
      </section>
      <Bars data={data} currency={currency} />
      <Share data={data} currency={currency} />
      <Platforms data={data} />
      <Clients data={data} currency={currency} />
    </div>
  );
}

function Period({ value, set, label }: { value: string; set: (v: string) => void; label: string }) {
  const t = useT();
  return (
    <Select className="pill" value={value} onChange={(e) => set(e.target.value)} aria-label={label}>
      {PERIODS.map((p) => <option key={p} value={p}>{t("{n} days", { n: p })}</option>)}
    </Select>
  );
}

// Pick a client, type a monthly budget, see what it likely brings, save it.
function PlanCard({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const [id, setId] = useState("");
  const [amount, setAmount] = useState("");
  const [state, action, pending] = useActionState(saveBudgets, null);
  const [won, setWon] = useState<{ name: string; amount: number } | null>(null);
  const c = data.plan.find((p) => String(p.id) === id);
  const n = Number(amount.replace(/,/g, "")) || 0;
  const spent = c ? c.month : data.plan.reduce((a, p) => a + p.month, 0);
  const budget = c ? c.budget : data.plan.reduce((a, p) => a + p.budget, 0);
  const likely = c?.model && n > 0 ? c.model.results30 * Math.pow(n / c.model.spend30, c.model.b) : null;
  // Only when a save comes back, not when the client or amount changes later.
  useEffect(() => {
    if (state?.ok && c) setWon({ name: c.name, amount: n });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form className="tile plan" action={action}>
      <div className="plan-card">
        <div className="plan-top">
          <div>
            <span>{t("Spent this month")}</span>
            <strong className="num"><Roll text={money(spent, currency)} /></strong>
            <small>{budget > 0 ? t("of {amount} budget", { amount: money(budget, currency, { compact: true }) }) : t("No monthly budget yet")}</small>
          </div>
          <Select className="pill glass" value={id} onChange={(e) => { setId(e.target.value); const x = data.plan.find((p) => String(p.id) === e.target.value); setAmount(x?.budget ? Math.round(x.budget).toLocaleString("en-US") : ""); }} aria-label={t("Client")}>
            <option value="">{t("All clients")}</option>
            {data.plan.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <div className="plan-foot">
          <span className="plan-logos">{data.platforms.slice(0, 3).map((p) => <PlatformLogo key={p.id} id={p.id} size={24} />)}</span>
          <Link href="/app/mixer" className="btn white sm"><IconMixer />{t("Mixer")}</Link>
          <button type="submit" className="btn ink sm" disabled={!c || n <= 0 || n === Math.round(c.budget) || pending} aria-busy={pending}>{t("Set budget")}</button>
        </div>
      </div>
      <div className="plan-row">
        {c ? (
          <>
            <label htmlFor="plan-amount">{t("Monthly budget")}<small>{state && !state.ok ? state.message : likely != null ? t("about {n} results", { n: count(Math.round(likely)) }) : c.model ? t("Type an amount to see what it likely brings") : t("Not enough history for an estimate")}</small></label>
            <span className="plan-amount"><b>{currency}</b><input id="plan-amount" inputMode="numeric" autoComplete="off" placeholder="0" value={amount} onChange={(e) => { const d = e.target.value.replace(/[^\d]/g, "").slice(0, 11); setAmount(d ? Number(d).toLocaleString("en-US") : ""); }} /></span>
            <input type="hidden" name={`b${c.id}`} value={n} />
          </>
        ) : (
          <p>{t("Pick a client above to set its monthly budget.")}</p>
        )}
      </div>
      {won && <Success title={t("Budget saved")} body={t("{name} now has {amount} a month. Pacing and alerts follow it from today. Nothing changed on the ad platforms.", { name: won.name, amount: money(won.amount, currency) })} onClose={() => setWon(null)} />}
    </form>
  );
}

function Kpi({ data, currency, of }: { data: HomeData; currency: string; of: "spend" | "results" }) {
  const t = useT();
  const [p, setP] = useState("30");
  const k = of === "spend" ? 1 : 2;
  const { now, diff, series } = useMemo(() => {
    const n = Number(p);
    const since = addDays(data.to, -n + 1);
    const prev = addDays(since, -n);
    const map = new Map(data.days.map((d) => [d[0], d[k] as number]));
    const series = Array.from({ length: n }, (_, i) => map.get(addDays(since, i)) ?? 0);
    const sum = (a: string, b: string) => data.days.reduce((x, d) => (d[0] >= a && d[0] < b ? x + (d[k] as number) : x), 0);
    const now = sum(since, addDays(data.to, 1));
    return { now, diff: change(now, sum(prev, since)), series };
  }, [data, p, k]);
  // Today is still running, so the line stops at yesterday.
  const up = (diff ?? 0) >= 0;
  // More or less spend is neither good nor bad; more results are good.
  const tone = of === "spend" || diff == null ? "calm" : up ? "good" : "bad";
  const title = of === "spend" ? t("Total spend") : t("Total results");
  const top = data.rows.filter((r) => r.id != null).slice(0, 2);
  return (
    <section className="tile kpi-tile">
      <header><h2>{title}</h2><Period value={p} set={setP} label={t("Period")} /></header>
      <div className="kpi-line">
        <strong className="num"><Roll text={of === "spend" ? money(now, currency, { compact: now >= 1e6 }) : count(now)} /></strong>
        {diff != null && <span className={`delta ${tone}`} title={t("Against the {n} days before", { n: p })}>{up ? "▲" : "▼"} {Math.abs(diff * 100).toFixed(Math.abs(diff) < 0.1 ? 1 : 0)}%</span>}
      </div>
      <Wave key={p} values={data.current ? series.slice(0, -1) : series} color={tone === "bad" ? "#e5738a" : of === "spend" ? "#8b93e6" : "#5fcf66"} />
      <footer>
        <span className="faces">{top.map((r, i) => <span key={r.id} className={`face f${i}`}>{initials(r.name)}</span>)}</span>
        {t("{n} clients", { n: data.rows.filter((r) => r.id != null).length })}
      </footer>
    </section>
  );
}

const COLS = 8;
type Bar = { key: string; label: string; long: string; spend: number; results: number };

function Bars({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const lang = useLang();
  const make = useMemo(() => {
    const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat(dateLocale(lang), { ...o, timeZone: "UTC" }); return (iso: string) => x.format(new Date(`${iso}T00:00:00Z`)); };
    const [mon, month, dm, wd, full] = [f({ month: "short" }), f({ month: "long", year: "numeric" }), f({ day: "numeric", month: "short" }), f({ weekday: "short" }), f({ weekday: "long", day: "numeric", month: "long" })];
    const collect = (keyOf: (d: string) => number, label: (i: number) => [string, string]): Bar[] => {
      const out = Array.from({ length: COLS }, (_, i) => { const [l, g] = label(i); return { key: String(i), label: l, long: g, spend: 0, results: 0 }; });
      for (const [d, s, r] of data.days) { const i = keyOf(d); if (i >= 0 && i < COLS) { out[i].spend += s; out[i].results += r; } }
      return out;
    };
    const ago = (d: string) => Math.round((Date.parse(data.to) - Date.parse(d)) / 864e5);
    const [y, m] = data.to.split("-").map(Number);
    return {
      day: () => collect((d) => COLS - 1 - ago(d), (i) => { const d = addDays(data.to, i - COLS + 1); return [wd(d), full(d)]; }),
      week: () => collect((d) => COLS - 1 - Math.floor(ago(d) / 7), (i) => { const e = addDays(data.to, (i - COLS + 1) * 7); return [dm(addDays(e, -6)), `${dm(addDays(e, -6))} – ${dm(e)}`]; }),
      month: () => collect((d) => { const [a, b] = d.split("-").map(Number); return COLS - 1 - ((y - a) * 12 + m - b); }, (i) => { const d = new Date(Date.UTC(y, m - 1 - (COLS - 1 - i), 1)).toISOString().slice(0, 10); return [mon(d), month(d)]; }),
    };
  }, [data, lang]);
  type Mode = keyof typeof make;
  const [mode, setMode] = useState<Mode>(() => (["month", "week"] as const).find((k) => make[k]().filter((b) => b.spend > 0).length >= 5) ?? "day");
  const bars = make[mode]();
  const [on, setOn] = useState<number | null>(null);
  const top = Math.max(...bars.map((b) => b.spend), 1);
  const used = bars.filter((b) => b.spend > 0);
  const avg = used.reduce((a, b) => a + b.spend, 0) / (used.length || 1);
  const usual = safeDiv(bars.reduce((a, b) => a + b.spend, 0), bars.reduce((a, b) => a + b.results, 0));
  const kind = (b: Bar) => { const c = safeDiv(b.spend, b.results); return !b.results || c > usual * 1.05 ? "dear" : c < usual * 0.95 ? "good" : "usual"; };
  const word = { good: t("Cheaper results"), usual: t("Usual cost"), dear: t("Costlier results") };
  const hot = on ?? COLS - 1;

  return (
    <section className="tile bars-tile">
      <header>
        <h2>{t("Spend flow")}</h2>
        <Select className="pill" value={mode} onChange={(e) => { setMode(e.target.value as Mode); setOn(null); }} aria-label={t("Period")}>
          <option value="month">{t("Monthly")}</option><option value="week">{t("Weekly")}</option><option value="day">{t("Daily")}</option>
        </Select>
        <Link href="/app/flow" className="round" aria-label={t("See the money move")} title={t("See the money move")}><Expand /></Link>
      </header>
      <ul className="key"><li style={{ "--c": GREEN } as React.CSSProperties}>{word.good}</li><li style={{ "--c": LIME } as React.CSSProperties}>{word.usual}</li><li style={{ "--c": MIST } as React.CSSProperties}>{word.dear}</li></ul>
      <div className="bars" key={mode} onPointerLeave={() => setOn(null)}>
        <span className="bars-avg" style={{ bottom: `${(avg / top) * 88}%` }} title={t("Average {amount}", { amount: money(avg, currency) })} />
        {bars.map((b, i) => {
          const h = b.spend > 0 ? Math.max(5, (b.spend / top) * 88) : 0;
          const text = `${b.long}: ${money(b.spend, currency)}, ${t("{n} results", { n: count(b.results) })}`;
          return (
            <div key={b.key} className="bar" tabIndex={0} role="img" aria-label={text} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} style={{ "--n": i } as React.CSSProperties}>
              <i className="rest" />
              {h > 0 && <i className={`fill ${kind(b)}`} style={{ height: `${h}%` }} />}
              {on === i && (
                <div className="tip" data-end={i > COLS / 2 || undefined} style={{ bottom: `min(${h}% + 8px, 100% - 60px)` }}>
                  <span>{b.long}</span>
                  <b>{money(b.spend, currency)}</b>
                  <span>{b.results > 0 ? `${t("{n} results", { n: count(b.results) })}, ${t("{amount} each", { amount: money(b.spend / b.results, currency) })}` : t("No results")}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="bars-x" aria-hidden>{bars.map((b, i) => <span key={b.key} data-on={i === hot || undefined}>{b.label}</span>)}</div>
    </section>
  );
}

function Share({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const [p, setP] = useState("30");
  const since = addDays(data.to, -Number(p) + 1);
  const sums = new Map<string, number>();
  for (const [d, s, v] of data.bySource) if (d >= since) sums.set(s, (sums.get(s) ?? 0) + v);
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  const parts = [...sums.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([s, v], i) => ({ key: s, label: t(SOURCE_LABEL[s as keyof typeof SOURCE_LABEL]), share: v / total, color: SHARE[i % SHARE.length] }));
  return (
    <section className="tile share-tile">
      <header><h2>{t("Platforms")}</h2><Period value={p} set={setP} label={t("Period")} /></header>
      <ul className="key">{parts.map((x) => <li key={x.key} style={{ "--c": x.color } as React.CSSProperties}>{x.label}</li>)}</ul>
      {total > 0 ? (
        <Donut key={p} parts={parts}>
          <text className="donut-sum" x="110" y="108" textAnchor="middle">{money(total, currency, { compact: true })}</text>
          <text className="donut-sub" x="110" y="125" textAnchor="middle">{t("Spent")}</text>
        </Donut>
      ) : <p className="muted">{t("No spend in this period.")}</p>}
    </section>
  );
}

function Platforms({ data }: { data: HomeData }) {
  const t = useT();
  const bad = data.platforms.filter((p) => !p.ok);
  return (
    <section className="tile links-tile">
      <div className="links-logos">{data.platforms.slice(0, 5).map((p) => <PlatformLogo key={p.id} id={p.id} size={46} />)}</div>
      <p>{bad.length ? t(bad.length === 1 ? "{names} needs reconnecting, so recent numbers may be missing." : "{names} need reconnecting, so recent numbers may be missing.", { names: bad.map((p) => t(SOURCE_LABEL[p.id])).join(bad.length === 2 ? t(" and ") : t(", ")) }) : t("Every platform is connected. Numbers refresh each day.")}</p>
      <Link href="/app/connections" className="btn secondary block">{bad.length ? t("Reconnect") : t("See all")}</Link>
    </section>
  );
}

function Clients({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const [q, setQ] = useState("");
  const rows = data.rows.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section className="tile table-tile">
      <header>
        <h2>{t("Clients")}</h2>
        <label className="find"><IconSearch /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Find a client")} aria-label={t("Find a client")} /></label>
        <Link href="/app/clients" className="round" aria-label={t("See all clients")} title={t("See all clients")}><Expand /></Link>
      </header>
      <div className="home-scroll">
        <table>
          <thead><tr><th>{t("Client")}</th><th>{t("Platforms")}</th><th className="n">{t("Spend")}</th><th className="n">{t("Results")}</th><th className="n">{t("Cost per result")}</th><th className="n">{t("Results change")}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const d = change(r.results, r.before);
              return (
                <tr key={r.id ?? "none"}>
                  <td><Link href={r.slug ? `/app/clients/${r.slug}` : "/app/team#accounts"} className="who"><span className={`face f${i % 4}`}>{initials(r.name)}</span>{r.name}</Link></td>
                  <td className="muted">{r.sources.map((s) => t(SOURCE_LABEL[s])).join(t(", "))}</td>
                  <td className="n num">{money(r.spend, currency)}</td>
                  <td className="n num">{count(r.results)}</td>
                  <td className="n num">{r.results > 0 ? money(r.spend / r.results, currency) : "–"}</td>
                  <td className="n">{d == null ? <span className="muted">–</span> : <span className={`delta ${d >= 0 ? "good" : "bad"}`}>{d >= 0 ? "▲" : "▼"} {Math.abs(d * 100).toFixed(0)}%</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="muted home-none">{t("No client matches that.")}</p>}
      </div>
    </section>
  );
}

const Expand = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6" /></svg>;
