"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { saveBudgets } from "@/app/app/actions";
import { IconBolt, IconChart, IconMixer, IconSpark } from "@/components/icons";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Select } from "@/components/Select";
import { Dawn, Foot, Hero, Light, Panels, Rows, Say, Split, Wear, type Card, type Step } from "@/components/story/scenes";
import { Story } from "@/components/story/Story";
import { SITE } from "@/lib/config";
import { change, count, money } from "@/lib/format";
import type { HomeData } from "@/lib/home";
import { dateLocale } from "@/lib/i18n";
import { useLang, useT } from "@/lib/i18n/client";
import { SOURCE_LABEL } from "@/lib/sources";
import { Bars, Share } from "./charts";
import { Success } from "./bits";

const TONES = ["t-ember", "t-sand", "t-forest", "t-gold", "t-clay"];
const pct = (n: number) => `${Math.abs(n * 100).toFixed(0)}%`;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// Home, told as one scroll. Every figure is from the same daily numbers as the reports.
export function HomeStory({ data, currency, workspace, health }: { data: HomeData; currency: string; workspace: string; health?: React.ReactNode }) {
  const t = useT();
  const lang = useLang();
  const day = (iso: string) => new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const hint = t("Scroll to continue");
  const short = (n: number) => money(n, currency, { compact: n >= 1e6 });

  const rows = data.rows.filter((r) => r.spend > 0);
  const known = rows.filter((r) => r.id != null);
  const since = addDays(data.to, -29);
  const sum = (a: string, b: string, k: 1 | 2) => data.days.reduce((x, d) => (d[0] >= a && d[0] <= b ? x + d[k] : x), 0);
  const [spend, results] = [sum(since, data.to, 1), sum(since, data.to, 2)];
  const diff = change(results, sum(addDays(since, -30), addDays(since, -1), 2));
  const month = data.plan.reduce((a, p) => a + p.month, 0);
  const budgeted = data.plan.filter((p) => p.budget > 0);
  const budget = budgeted.reduce((a, p) => a + p.budget, 0);
  // Only clients that have a budget count towards how much of it is used.
  const used = budget > 0 ? budgeted.reduce((a, p) => a + p.month, 0) / budget : null;

  const cost = (r: (typeof rows)[number]) => (r.results > 0 ? r.spend / r.results : Infinity);
  const priced = known.filter((r) => r.results > 0).sort((a, b) => cost(a) - cost(b));
  const best = priced[0];
  // The dearest one, only when there is something to compare it with.
  const hot = priced.length > 1 ? priced[priced.length - 1] : undefined;

  const cards: Card[] = (known.length ? known : rows).slice(0, 6).map((r, i) => {
    const d = change(r.results, r.before);
    return {
      key: String(r.id ?? "none"),
      tone: TONES[i % TONES.length],
      small: <span>{r.name}</span>,
      big: (
        <Link href={r.slug ? `/app/clients/${r.slug}` : "/app/team#accounts"}>
          <h3 dir="auto">{r.name}</h3>
          <strong>{count(r.results)}<small>{t("results")}</small></strong>
          <dl><div><dt>{t("Spend")}</dt><dd>{short(r.spend)}</dd></div><div><dt>{t("Cost per result")}</dt><dd>{r.results > 0 ? money(cost(r), currency) : "–"}</dd></div><div><dt>{t("Results change")}</dt><dd>{d == null ? "–" : `${d >= 0 ? "▲" : "▼"} ${pct(d)}`}</dd></div></dl>
        </Link>
      ),
    };
  });

  const steps: [Step, Step, Step] = [
    best
      ? { icon: <IconChart />, title: t("Best value"), body: t("{name} pays {amount} for each result, the least of all clients in these 30 days.", { name: best.name, amount: money(cost(best), currency) }), head: best.name, note: t("{n} results from {amount}", { n: count(best.results), amount: short(best.spend) }), sum: money(cost(best), currency) }
      : { icon: <IconChart />, title: t("Best value"), body: t("No results have been counted in these 30 days yet."), head: t("No results yet"), note: t("Spent"), sum: short(spend) },
    hot
      ? { icon: <IconBolt />, title: t("Running hot"), body: t("{name} pays {amount} for each result, the most of all clients. Worth a look first.", { name: hot.name, amount: money(cost(hot), currency) }), head: hot.name, note: t("{n} times the best client", { n: (cost(hot) / cost(best)).toFixed(1) }), sum: money(cost(hot), currency) }
      : { icon: <IconBolt />, title: t("Running hot"), body: t("With two or more clients getting results, the most expensive one shows here."), head: t("Nothing to compare"), note: t("Spent"), sum: short(spend) },
    used != null
      ? { icon: <IconMixer />, title: t("This month’s budget"), body: t("{spent} of {budget} is used across the clients that have a budget. The orange arc is the part already spent.", { spent: short(budgeted.reduce((a, p) => a + p.month, 0)), budget: short(budget) }), head: t("{n} of the budget used", { n: pct(used) }), note: t("{n} clients have a budget", { n: budgeted.length }), sum: pct(used) }
      : { icon: <IconMixer />, title: t("This month’s budget"), body: t("No client has a monthly budget yet. Set one further down this page."), head: t("No budget set"), note: t("Spent this month"), sum: short(month) },
  ];

  const brief = data.brief.items;
  return (
    <Story mark={`${SITE.assets}/mark.png`} line={data.days.slice(-60).map((d) => d[1])}>
      <h1 className="sr-only">{t("Home")}</h1>
      <nav className="s-jumps" aria-label={t("On this page")}>
        <a href="#top" data-jump=""><span>{t("Intro")}</span></a><a href="#clients" data-jump=""><span>{t("Clients")}</span></a><a href="#charts" data-jump=""><span>{t("Charts")}</span></a><a href="#table" data-jump=""><span>{t("Table")}</span></a><a href="#budget" data-jump=""><span>{t("Budget")}</span></a>
      </nav>
      <Link href="/app/briefing" className="s-tab" tabIndex={-1} aria-hidden><span>{t("Briefing")}</span></Link>
      <Hero
        id="top"
        kicker={data.current ? t("The last 30 days, on one desk.") : t("Numbers up to {day}, the last day with spend.", { day: day(data.to) })}
        name={workspace}
        lead={<>{data.brief.title} <Link href="/app/briefing">{t("Open briefing")}</Link></>}
        card={<><b className="num">{money(month, currency)}</b>{t("Spent this month")}</>}
        note={budget > 0 ? t("of {amount} budget", { amount: money(budget, currency, { compact: true }) }) : t("No monthly budget yet")}
        hint={hint}
        extra={health && <div className="s-health">{health}</div>}
      />
      <Say
        left={t("{amount} spent.", { amount: short(spend) })}
        right={diff == null ? t("It brought {n} results.", { n: count(results) }) : t(diff >= 0 ? "It brought {n} results, {p} more than the 30 days before." : "It brought {n} results, {p} fewer than the 30 days before.", { n: count(results), p: pct(diff) })}
        foot={<Link href="/app/overview">{t("Full report")}</Link>}
      />
      <Dawn
        title={t("Ask your numbers")}
        tag={t("AI analyst")}
        left={<button type="button" className="s-ask" onClick={() => window.dispatchEvent(new Event("open-analyst"))}><IconSpark /><hr /><small className="s-caps">{t("Ask a question")}</small></button>}
        right={t("Type it the way you would say it. The answer comes from this workspace’s own data.")}
      />
      {cards.length > 0 && <Wear id="clients" small={t("So many clients,")} big={t("side by side")} cards={cards} hint={hint} />}
      <Split steps={steps} part={used ?? 0} />
      <Light id="charts" small={t("Week after week,")} big={t("momentum")} body={t("Green had cheaper results than usual, sand was about usual, and orange cost more.")}>
        <article className="s-lc forest"><h3 className="s-caps">{t("Results in 30 days")}</h3><p>{results > 0 ? t("{amount} each", { amount: money(spend / results, currency) }) : t("No results yet")}</p><b className="num">{count(results)}</b></article>
        <Bars data={data} currency={currency} />
        <Share data={data} currency={currency} />
      </Light>
      <Rows id="table" title={t("Clients")}>
        {rows.map((r) => {
          const d = change(r.results, r.before);
          return (
            <Link key={r.id ?? "none"} href={r.slug ? `/app/clients/${r.slug}` : "/app/team#accounts"} className="s-row" data-row="">
              <div>
                <span className="s-row-logos">{r.sources.map((s) => <PlatformLogo key={s} id={s} size={20} label={t(SOURCE_LABEL[s])} />)}</span>
                <h3 dir="auto">{r.name}</h3>
                <p>{t("{amount} spent", { amount: short(r.spend) })}, {r.results > 0 ? <em>{t("{amount} a result", { amount: money(cost(r), currency) })}</em> : <em>{t("no results")}</em>}</p>
              </div>
              <div className="s-row-n"><b className="num">{count(r.results)}</b><small>{t("results")}{d != null && <span data-up={d >= 0 || undefined}> {d >= 0 ? "▲" : "▼"} {pct(d)}</span>}</small></div>
            </Link>
          );
        })}
        {!rows.length && <p className="muted">{t("No spend in this period.")}</p>}
      </Rows>
      {brief.length > 1 && <Panels hint={hint} items={brief.map((b, i) => ({ key: b.key, tone: TONES[i % 3], top: i ? t("Today’s briefing") : t("Yesterday"), big: b.title, art: <div className="s-panel-say"><p>{b.body}</p><Link href={b.href ?? "/app/briefing"} className="s-btn">{b.cta ?? t("Open briefing")}</Link></div> }))} />}
      {data.plan.length > 0 && <Budget data={data} currency={currency} />}
      <Foot one={t("That is the whole picture.")} two={t("What changes today?")} action={<Link href="/app/mixer" className="s-btn">{t("Open the Mixer")}</Link>}>
        <Link href="/app/flow">{t("Flow")}</Link><Link href="/app/overview">{t("Overview")}</Link><Link href="/app/connections">{t("Connections")}</Link><a href="#top">{t("Back to the top")}</a>
      </Foot>
    </Story>
  );
}

// Pick a client, type a monthly budget, see what it likely brings, save it.
function Budget({ data, currency }: { data: HomeData; currency: string }) {
  const t = useT();
  const fmt = (n: number) => (n ? Math.round(n).toLocaleString("en-US") : "");
  const [id, setId] = useState(data.plan[0].id);
  const c = data.plan.find((p) => p.id === id) ?? data.plan[0];
  const [amount, setAmount] = useState(fmt(c.budget));
  const [state, action, pending] = useActionState(saveBudgets, null);
  const [won, setWon] = useState<{ name: string; amount: number } | null>(null);
  const n = Number(amount.replace(/,/g, "")) || 0;
  const likely = c.model && n > 0 ? c.model.results30 * Math.pow(n / c.model.spend30, c.model.b) : null;
  const top = Math.max(...data.plan.map((p) => p.budget), n, 1);
  const pick = (v: number) => { setId(v); setAmount(fmt(data.plan.find((p) => p.id === v)?.budget ?? 0)); };
  // Only when a save comes back, not when the client or amount changes later.
  useEffect(() => {
    if (state?.ok) setWon({ name: c.name, amount: n });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <section className="sc" data-scene="choose" id="budget" data-stack={n > top * 0.66 ? 3 : n > top * 0.33 ? 2 : 1} style={{ "--h": 1.8 } as React.CSSProperties}>
      <form className="pin s-choose" action={action}>
        <header><p className="s-caps">{t("Set a client’s")}</p><h2>{t("Budget")}</h2></header>
        {data.plan.length > 5
          ? <Select className="pill" value={String(id)} onChange={(e) => pick(Number(e.target.value))} aria-label={t("Client")}>{data.plan.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          : <div className="s-pills" role="group" aria-label={t("Client")}>{data.plan.map((p) => <button key={p.id} type="button" aria-pressed={p.id === id} onClick={() => pick(p.id)}>{p.name}</button>)}</div>}
        <div className="s-choose-l" key={id}><h3 dir="auto">{c.name}</h3><p>{t("{amount} spent this month.", { amount: money(c.month, currency) })} {c.budget > 0 ? t("The budget now is {amount}.", { amount: money(c.budget, currency) }) : t("No monthly budget yet")}</p></div>
        <div className="s-choose-r s-budget">
          <label htmlFor="plan-amount">{t("Monthly budget")}</label>
          <span><b>{currency}</b><input id="plan-amount" inputMode="numeric" autoComplete="off" placeholder="0" value={amount} onChange={(e) => { const d = e.target.value.replace(/[^\d]/g, "").slice(0, 11); setAmount(d ? Number(d).toLocaleString("en-US") : ""); }} /></span>
          <small role="status">{state && !state.ok ? state.message : likely != null ? t("about {n} results", { n: count(Math.round(likely)) }) : c.model ? t("Type an amount to see what it likely brings") : t("Not enough history for an estimate")}</small>
          <input type="hidden" name={`b${c.id}`} value={n} />
          <button type="submit" className="s-btn" disabled={n <= 0 || n === Math.round(c.budget) || pending} aria-busy={pending}>{t("Set budget")}</button>
        </div>
      </form>
      {won && <Success title={t("Budget saved")} body={t("{name} now has {amount} a month. Pacing and alerts follow it from today. Nothing changed on the ad platforms.", { name: won.name, amount: money(won.amount, currency) })} onClose={() => setWon(null)} />}
    </section>
  );
}
