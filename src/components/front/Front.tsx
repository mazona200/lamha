import Link from "next/link";
import { setPublicLang } from "@/app/lang-actions";
import { BrandMark } from "@/components/BrandMark";
import { IconBolt, IconChart, IconMixer } from "@/components/icons";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Dawn, Foot, Hero, Light, Mark, Panels, Rows, Say, Split, Wear, type Card } from "@/components/story/scenes";
import { Story } from "@/components/story/Story";
import { BRAND, SITE } from "@/lib/config";
import type { Source } from "@/lib/db/schema";
import { getLang, getT } from "@/lib/i18n/server";
import { SOURCE_LABEL } from "@/lib/sources";
import { Choose } from "./Choose";

// The page people see before signing in: one long scroll around a 3D coin.
// Any numbers drawn on it are illustrations and carry no amounts.

const SHOW: { id: Source; tone: string; line: string }[] = [
  { id: "meta", tone: "t-ember", line: "Facebook and Instagram, in one place." },
  { id: "google", tone: "t-sand", line: "Search and YouTube, beside everything else." },
  { id: "tiktok", tone: "t-forest", line: "What the videos cost, and what they brought." },
  { id: "snapchat", tone: "t-gold", line: "Swipes, spend and results, every day." },
  { id: "amazon", tone: "t-clay", line: "Ad sales next to the ads that made them." },
];

export async function Front() {
  const t = await getT();
  const lang = await getLang();
  const other = lang === "ar" ? "en" : "ar";
  const hint = t("Scroll to continue");
  const cards: Card[] = SHOW.map((s) => {
    const name = t(SOURCE_LABEL[s.id]);
    return { key: s.id, tone: s.tone, small: <PlatformLogo id={s.id} size={52} />, big: <><PlatformLogo id={s.id} size={132} /><h3>{name}</h3><p>{t(s.line)}</p></> };
  });
  return (
    <div className="public theme-dark tpl tpl-flow front">
      <Story mark={`${SITE.assets}/mark.png`}>
        <header className="s-nav">
          <Link href="#top" className="s-logo" data-logo><BrandMark size={28} /><span>{BRAND.name}</span></Link>
          <nav aria-label={t("Main navigation")}>
            <a href="#top" data-jump="">{t("Intro")}</a>
            <a href="#features" data-jump="">{t("Features")}</a>
            <a href="#answers" data-jump="">{t("Answers")}</a>
            <form action={setPublicLang}><input type="hidden" name="lang" value={other} /><button type="submit" lang={other}>{other === "ar" ? "العربية" : "English"}</button></form>
            <Link href="/login" className="s-nav-in">{t("Sign in")}</Link>
          </nav>
        </header>
        <Link href="/login" className="s-tab" tabIndex={-1} aria-hidden><span>{t("Sign in")}</span></Link>

        <Hero
          id="top"
          kicker={t("Made for clients. Built for numbers.")}
          name={BRAND.name}
          lead={t("Every client, every ad platform and every number that matters, on one desk and up to date each morning.")}
          card={t("Ad reporting by {brand}.", { brand: BRAND.name })}
          note={t("Your ad spend, taken seriously.")}
          hint={hint}
        />
        <Say left={t("Isn’t just a report.")} right={t("It is the whole story of the money: where it went, what came back, and what to change today.")} />
        <Dawn
          title={t("Fresh every morning")}
          tag={t("Updated daily")}
          left={<><IconBolt /><hr /><small className="s-caps">{t("No exports needed")}</small></>}
          right={t("The platforms are read overnight. The numbers are there before the first coffee.")}
        />
        <Wear small={t("So many platforms,")} big={t("one place")} cards={cards} hint={hint} />
        <Split
          id="features"
          part={0.72}
          steps={[
            { icon: <IconChart />, title: t("See every coin"), body: t("Spend, results and the cost of each result, by client, by platform and by campaign, against the days before."), head: t("One view of all the money"), note: t("One currency, converted at daily rates"), sum: "∑" },
            { icon: <IconBolt />, title: t("Feel the heat"), body: t("When results get expensive or a budget runs too fast, it shows up at the top of the day with a clear next step."), head: t("Know what is running hot"), note: t("Compared with each client’s own normal"), sum: "Δ" },
            { icon: <IconMixer />, title: t("Drawn to plan"), body: t("Set a monthly budget for each client and follow how much is used, how much is left and where the month will end."), head: t("Budgets that add up"), note: t("The orange arc is the part already spent"), sum: "%" },
          ]}
        />
        <Mark name={BRAND.name} title={t("Private to the edge")} body={t("Each client signs in to their own numbers and sees nobody else’s.")} />
        <Light small={t("No small print,")} big={t("transparency")} body={t("The same definition of a result on every page, for every client, so two people never argue over two numbers.")}>
          <article className="s-lc forest"><h3 className="s-caps">{t("Platforms we can read")}</h3><p>{t("Ads and delivery apps, plus anything you add by hand or by file.")}</p><b aria-hidden>8</b></article>
          <article className="s-lc"><h3 className="s-caps">{t("What came back")}</h3><div className="s-lc-bars" aria-hidden>{[34, 48, 41, 60, 55, 74, 68, 90].map((h, i) => <i key={i} style={{ height: `${h}%`, "--n": i } as React.CSSProperties} />)}</div><p>{t("Every week beside the one before it.")}</p></article>
          <article className="s-lc"><h3 className="s-caps">{t("Say it in your language")}</h3><div className="s-wheel" aria-hidden><div>{["Good morning", "صباح الخير", "Results", "النتائج", "Budget", "الميزانية", "Good morning", "صباح الخير"].map((w, i) => <span key={i}>{w}</span>)}</div></div><p>{t("English and Arabic, all the way through.")}</p></article>
        </Light>
        <Rows id="answers" title={t("Asked before you ask")}>
          {[
            [t("Who can see my numbers?"), t("Only the agency team and the people you give a login to."), "1"],
            [t("How often do they change?"), t("Once a day on their own, and whenever someone on the team refreshes them."), "24"],
            [t("Do I need to install anything?"), t("No. It opens in the browser, on a computer or a phone."), "0"],
            [t("What if a platform stops sending data?"), t("The page says so, names the platform and tells the team to reconnect it."), "!"],
          ].map(([q, a, n]) => <article key={n} className="s-row" data-row=""><div><h3>{q}</h3><p>{a}</p></div><b aria-hidden>{n}</b></article>)}
        </Rows>
        <Panels
          hint={hint}
          items={[
            { key: "money", tone: "t-ember", top: t("Pounds, riyals, dirhams, dollars"), big: t("Any currency"), art: <div className="s-art-coins" aria-hidden>{["EGP", "SAR", "AED", "USD"].map((c) => <i key={c}>{c}</i>)}</div> },
            { key: "phone", tone: "t-sand", top: t("In your pocket"), big: t("Works on your phone"), art: <div className="s-art-phone" aria-hidden><i /><i /><i /><i /></div> },
            { key: "ask", tone: "t-forest", top: t("A question is enough"), big: t("Ask your numbers"), art: <div className="s-art-chat" aria-hidden><p>{t("Which client got cheaper results this week?")}</p><p><i /><i /><i /></p></div> },
          ]}
        />
        <Choose />
        <Foot
          one={t("We watch the money.")}
          two={t("You make the next move.")}
          action={<Link href="/login" className="s-btn">{t("Sign in")}</Link>}
        >
          <Link href="/terms">{t("Terms")}</Link>
          <Link href="/privacy">{t("Privacy")}</Link>
          <Link href="/data-deletion">{t("Data deletion")}</Link>
          <small>© {new Date().getFullYear()} {BRAND.company || BRAND.name}</small>
        </Foot>
      </Story>
    </div>
  );
}
