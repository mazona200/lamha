import type { CSSProperties, ReactNode } from "react";
import { Draft } from "./Story";

// The scenes of the scrolling pages. They hold no state: Story sets --p (how
// far a scene has been scrolled) and the CSS in ember.css does the rest.

type P = { id?: string };
const css = (o: Record<string, string | number>) => o as CSSProperties;

// Words light up one after another as the scene is scrolled.
export function Words({ text, from = 0, span = 0.16 }: { text: string; from?: number; span?: number }) {
  const words = text.split(/\s+/);
  return <span className="words">{words.map((w, i) => <span key={i} style={css({ "--at": (from + (i / words.length) * span).toFixed(3) })}>{w} </span>)}</span>;
}
export const Hint = ({ text }: { text: string }) => <span className="s-hint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m8 10 4 4 4-4" /></svg>{text}</span>;

export function Hero({ id, kicker, name, lead, card, note, hint, extra }: P & { kicker: string; name: string; lead: ReactNode; card: ReactNode; note: ReactNode; hint: string; extra?: ReactNode }) {
  return (
    <section className="sc" data-scene="hero" id={id} style={css({ "--h": 2 })}>
      <div className="pin s-hero">
        <div className="s-name"><p>{kicker}</p><h1 dir="auto">{name}</h1></div>
        <p className="s-lead">{lead}</p>
        <div className="s-card"><div className="s-caps">{card}</div><hr /><p>{note}</p></div>
        <Hint text={hint} />
        {extra}
      </div>
    </section>
  );
}

export function Say({ id, left, right, foot }: P & { left: string; right: string; foot?: ReactNode }) {
  return (
    <section className="sc" data-scene="say" id={id} style={css({ "--h": 2.6 })}>
      <div className="pin s-say">
        <h2 className="s-caps"><Words text={left} from={0.1} /></h2>
        <p><Words text={right} from={0.24} span={0.26} /></p>
        {foot && <div className="s-foot">{foot}</div>}
      </div>
    </section>
  );
}

export function Dawn({ id, title, tag, left, right }: P & { title: string; tag: string; left?: ReactNode; right: string }) {
  return (
    <section className="sc" data-scene="dawn" id={id} style={css({ "--h": 2.2 })}>
      <div className="pin s-dawn">
        <i className="s-edge" aria-hidden />
        <header><h2><Words text={title} from={0.04} span={0.12} /></h2><span>{tag}</span></header>
        <div className="s-dawn-l">{left}</div>
        <p className="s-caps"><Words text={right} from={0.22} span={0.2} /></p>
      </div>
    </section>
  );
}

export type Card = { key: string; tone: string; big: ReactNode; small: ReactNode };
export function Wear({ id, small, big, cards, hint }: P & { small: string; big: string; cards: Card[]; hint: string }) {
  return (
    <section className="sc under" data-scene="wear" id={id} style={css({ "--h": 2.4 + cards.length * 0.55, "--n": cards.length, "--len": Math.max(6, big.length) })}>
      <div className="pin s-wear">
        <h2><small>{small}</small> <span>{big}</span></h2>
        <div className="s-strip" aria-hidden>{cards.map((c) => <div key={c.key} className={`s-mini ${c.tone}`}>{c.small}</div>)}</div>
        <div className="s-frame">
          <svg viewBox="0 0 100 100" fill="none" aria-hidden><circle cx="50" cy="50" r="48" /><path d="M50 1v3M50 96v3M1 50h3M96 50h3" /></svg>
          <div className="s-window"><div>{cards.map((c) => <article key={c.key} className={`s-big ${c.tone}`}>{c.big}</article>)}</div></div>
        </div>
        <Hint text={hint} />
      </div>
    </section>
  );
}

export type Step = { icon: ReactNode; title: string; body: ReactNode; head: string; note: ReactNode; sum: ReactNode };
export function Split({ id, steps, part }: P & { steps: [Step, Step, Step]; part?: number }) {
  return (
    <section className="sc" data-scene="split" id={id} style={css({ "--h": 5 })}>
      <div className="pin s-split">
        <i className="s-heat" aria-hidden />
        <div className="s-draft"><Draft part={part} /></div>
        <div className="s-side" aria-hidden />
        {steps.map((s, i) => (
          <div key={i} className="s-step" style={css({ "--a": i / 3, "--b": (i + 1) / 3 })}>
            <div className="s-step-t"><span className="s-ico">{s.icon}</span><h3 className="s-caps">{s.title}</h3><p>{s.body}</p></div>
            <div className="s-step-b"><hr /><h2 className="s-caps">{s.head}</h2></div>
            <div className="s-step-n"><p>{s.note}</p><strong>{s.sum}</strong></div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Mark({ name, title, body }: { name: string; title: string; body: string }) {
  return (
    <section className="sc" data-scene="mark" style={css({ "--h": 3 })}>
      <div className="pin s-mark">
        <p className="s-giant" aria-hidden>{name}</p>
        <div><h2 className="s-caps"><Words text={title} from={0.56} span={0.12} /></h2><p><Words text={body} from={0.66} span={0.14} /></p></div>
      </div>
    </section>
  );
}

export function Light({ id, small, big, body, children }: P & { small: string; big: string; body: ReactNode; children: ReactNode }) {
  return (
    <section className="s-light" data-scene="light" data-flow="" id={id} style={css({ "--len": Math.max(6, big.length) })}>
      <div className="s-leaves" aria-hidden><i /><i /><i /><i /><i /></div>
      <div className="s-light-top"><h2><small>{small}</small> <span>{big}</span></h2><p>{body}</p></div>
      <div className="s-light-cards">{children}</div>
    </section>
  );
}

export function Rows({ id, title, children }: P & { title: string; children: ReactNode }) {
  return (
    <section className="s-rows" data-scene="rows" data-flow="" id={id}>
      <h2 className="s-caps">{title}</h2>
      {children}
    </section>
  );
}

export function Panels({ id, items, hint }: P & { items: { key: string; tone: string; top: string; big: string; art: ReactNode }[]; hint: string }) {
  return (
    <section className="sc" data-scene="panels" id={id} style={css({ "--h": 1 + items.length * 0.8, "--n": items.length })}>
      <div className="pin s-panels">
        <div className="s-track">{items.map((x) => <article key={x.key} className={`s-panel ${x.tone}`}><p className="s-caps">{x.top}</p><h2>{x.big}</h2>{x.art}</article>)}</div>
        <Hint text={hint} />
      </div>
    </section>
  );
}

export function Foot({ id, one, two, action, children }: P & { one: string; two: string; action: ReactNode; children?: ReactNode }) {
  return (
    <section className="s-end" data-scene="foot" data-flow="" id={id}>
      <div className="s-end-t"><p className="s-caps">{one}</p><p className="s-caps">{two}</p>{action}</div>
      <div className="s-end-b">{children}</div>
    </section>
  );
}
