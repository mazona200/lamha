"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Platform = "ios-safari" | "ios-other" | "android" | "desktop";

// Registers the service worker and offers "Install app". It always does
// something: the browser's own install prompt when one is available, otherwise
// step-by-step instructions for this device.
export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [platform, setPlatform] = useState<Platform>("desktop");
  const [installed, setInstalled] = useState(true);
  const [help, setHelp] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if ("serviceWorker" in navigator && location.hostname !== "localhost") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const iosOther = ios && /crios|fxios|edgios|opios/i.test(ua);
    setPlatform(ios ? (iosOther ? "ios-other" : "ios-safari") : /android/i.test(ua) ? "android" : "desktop");

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
      setHelp(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  const install = async () => {
    if (prompt) {
      try {
        await prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === "accepted") setInstalled(true);
      } catch {
        setHelp(true);
      }
      setPrompt(null); // a prompt can only be used once
      return;
    }
    setHelp(true);
  };

  const steps: Record<Platform, { title: string; items: React.ReactNode[]; note?: string }> = {
    "ios-safari": {
      title: "Install on your iPhone",
      items: [
        <>Tap the <b>Share</b> button <ShareIcon /> at the bottom of Safari (top right on iPad).</>,
        <>Scroll down and tap <b>Add to Home Screen</b>.</>,
        <>Tap <b>Add</b>. Open the app from your home screen — it runs full screen.</>,
      ],
    },
    "ios-other": {
      title: "Open this page in Safari to install",
      items: [<>Copy this page’s address.</>, <>Open it in <b>Safari</b>.</>, <>Tap <b>Share</b> <ShareIcon /> → <b>Add to Home Screen</b> → <b>Add</b>.</>],
      note: "On iPhone only Safari can install web apps.",
    },
    android: {
      title: "Install on your phone",
      items: [<>Tap Chrome’s <b>⋮</b> menu (top right).</>, <>Tap <b>Install app</b> (or <b>Add to Home screen</b>).</>, <>Tap <b>Install</b>.</>],
      note: "Using Samsung Internet? Tap the menu ☰ → Add page to → Home screen.",
    },
    desktop: {
      title: "Install on this computer",
      items: [
        <>In <b>Chrome</b> or <b>Edge</b>, click the install icon <InstallIcon /> at the right end of the address bar.</>,
        <>Or open the browser menu → <b>Cast, save and share</b> → <b>Install page as app</b> (Chrome) / <b>Apps</b> → <b>Install this site as an app</b> (Edge).</>,
        <>On a Mac with <b>Safari</b>: File → <b>Add to Dock</b>.</>,
      ],
    },
  };
  const s = steps[platform];

  return (
    <>
      <button type="button" className="install-btn" onClick={install}>
        <InstallIcon />
        Install app
      </button>
      {help &&
        mounted &&
        // Portal to <body>: the sidebar's blur/transform would otherwise trap a fixed overlay inside it.
        createPortal(
          <div className="ios-help" role="dialog" aria-modal="true" aria-label={s.title} onClick={() => setHelp(false)}>
            <div className="ios-card" onClick={(e) => e.stopPropagation()}>
              <b style={{ fontSize: 16 }}>{s.title}</b>
              <ol>
                {s.items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ol>
              {s.note && <p className="small subtle">{s.note}</p>}
              <button type="button" className="btn" onClick={() => setHelp(false)} autoFocus>
                Got it
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "-3px" }} aria-label="Share">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11v9h12v-9" />
    </svg>
  );
}

function InstallIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "-4px", flex: "none" }} aria-hidden>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M12 7v7M9 11l3 3 3-3" />
    </svg>
  );
}
