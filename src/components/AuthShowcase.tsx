"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { SOURCE_COLOR, SourceIcon } from "@/lib/sources";
import type { Source } from "@/lib/db/schema";
import { useCountUp } from "./useCountUp";
import { BrandMark } from "./BrandMark";

const ORBIT: Source[] = ["meta", "google", "tiktok", "snapchat", "amazon", "talabat"];

// Example messages cycling on the sign-in side: what AdNexus does, shown as
// the alerts and numbers an agency would see.
const MOMENTS = [
  { tone: "bad", title: "Overspend caught", body: "Herbs India would pass its budget by EGP 12K. Flagged 9 days early." },
  { tone: "good", title: "True ROAS 3.8×", body: "Ads claimed 5.7×. After COD cancellations and returns, this is the real number." },
  { tone: "warn", title: "Ads stopped spending", body: "Isis spent nothing since 10:00. Card declined on Meta." },
  { tone: "good", title: "Client approved", body: "Stitch & Seed approved the November budget from their phone." },
] as const;

export function AuthShowcase() {
  const t = useT();
  const [i, setI] = useState(0);
  const spend = useCountUp(41820, 1600, true);
  const roas = useCountUp(382, 1800, true);
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % MOMENTS.length), 3800);
    return () => clearInterval(id);
  }, []);
  const m = MOMENTS[i];

  return (
    <div className="auth-show" aria-hidden>
      <div className="orbit">
        <div className="orbit-ring r1" />
        <div className="orbit-ring r2" />
        <div className="orbit-core"><BrandMark className="orbit-mark" /></div>
        <div className="orbit-spin">
          {ORBIT.map((s, k) => (
            <span key={s} className="orbit-node" style={{ ["--k" as string]: k, ["--n" as string]: ORBIT.length, ["--c" as string]: SOURCE_COLOR[s] }}>
              <span className="orbit-node-in"><SourceIcon s={s} tile size={38} /></span>
            </span>
          ))}
        </div>
      </div>

      <div className="float-card fc-spend">
        <span className="small muted">{t("Spend today · all clients")}</span>
        <b>EGP {Math.round(spend).toLocaleString("en-US")}</b>
        <svg viewBox="0 0 120 32" className="draw-line"><path d="M2 26 L18 22 L30 24 L44 14 L58 17 L72 9 L86 12 L100 5 L118 7" /></svg>
      </div>
      <div className="float-card fc-roas">
        <span className="small muted">{t("True ROAS")}</span>
        <b className="good">{(roas / 100).toFixed(2)}×</b>
      </div>

      <div className={`moment ${m.tone}`} key={i}>
        <i className="moment-dot" />
        <div>
          <b>{t(m.title)}</b>
          <p>{t(m.body)}</p>
        </div>
      </div>
      <p className="auth-show-caption small">{t("Example of what your team sees each morning")}</p>
    </div>
  );
}
