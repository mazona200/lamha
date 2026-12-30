"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

// Three ways in. Picking one changes the words and how many coins are stacked.
export function Choose() {
  const t = useT();
  const [at, setAt] = useState(0);
  const roles = [
    { name: t("Client"), body: t("Your own page with your own numbers, and a short briefing each day."), list: [t("Only your numbers"), t("Budget and results"), t("English or Arabic")] },
    { name: t("Team"), body: t("Every client side by side, with what needs a decision at the top."), list: [t("All clients"), t("Daily briefing"), t("Budget planning")] },
    { name: t("Owner"), body: t("Everything the team sees, plus the connections, the logins and the settings."), list: [t("Everything above"), t("Connections"), t("Team and client logins")] },
  ];
  const r = roles[at];
  return (
    <section className="sc" data-scene="choose" data-stack={at + 1} style={{ "--h": 2 } as React.CSSProperties}>
      <div className="pin s-choose">
        <header><p className="s-caps">{t("Choose your own")}</p><h2>{t("Seat")}</h2></header>
        <div className="s-pills" role="group" aria-label={t("Choose your own")}>{roles.map((x, i) => <button key={x.name} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{x.name}</button>)}</div>
        <div className="s-choose-l" key={`l${at}`}><h3>{r.name}</h3><p>{r.body}</p></div>
        <ul className="s-choose-r" key={`r${at}`}>{r.list.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
    </section>
  );
}
