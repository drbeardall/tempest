"use client";
/* eslint-disable @next/next/no-img-element -- Shared screens also run in the static application. */

/** Compact brand bar and gold tabs from the owner's reference screens. */
import { useState } from "react";
import type { Host } from "./host.ts";
import { Sheets } from "./sheets.tsx";
import { StoreProvider, useStore } from "./store.tsx";
import type { Route } from "./store.tsx";
import { Icon } from "./svg.tsx";
import Guard from "./views/Guard.tsx";
import Guide from "./views/Guide.tsx";
import Health from "./views/Health.tsx";
import More from "./views/More.tsx";
import Navigate from "./views/Navigate.tsx";
import Plan from "./views/Plan.tsx";
import Today from "./views/Today.tsx";

export interface BrandText { displayName: string; tagline: string; descriptor: string }
const TABS: { route: Route; label: string; icon: string }[] = [
  { route: "today", label: "Today", icon: "today" },
  { route: "plan", label: "Explore", icon: "plan" },
  { route: "guard", label: "Guard", icon: "guard" },
  { route: "navigate", label: "Navigate", icon: "compass" },
  { route: "health", label: "Health", icon: "heart" },
];

function Header({ brand }: { brand: BrandText }) {
  const { route, go, open, today, host } = useStore();
  const [logoFailed, setLogoFailed] = useState(false);
  const count = today.tray.active.length + today.tray.upcoming.length;
  return <div className="vr-chrome">
    <header className="vr-brandbar">
      <button type="button" className="vr-chrome-button" onClick={() => go("more")} aria-label="Data & Power" aria-current={route === "more" ? "page" : undefined}><Icon name="menu" size={23} /></button>
      <button type="button" className="vr-wordmark" onClick={() => go("today")} aria-label={`${brand.displayName}: go to Today`}>
        {!logoFailed ? <img src={host.asset("scenes/mark.webp")} alt="" width={62} height={26} onError={() => setLogoFailed(true)} /> : <Icon name="plan" size={30} />}
        <span>{brand.displayName}</span>
      </button>
      <div className="vr-header-actions">
        <button type="button" className="vr-guide-link" onClick={() => go("guide")} aria-label="Ask the Guide"><Icon name="guide" size={20} /><span>Ask the Guide</span></button>
        <button type="button" className="vr-chrome-button" onClick={() => go("guard")} aria-label={count ? `${count} official alerts. Open Guard` : "Alerts and advisories: open Guard"}><Icon name="bell" size={22} />{count > 0 ? <span className="vr-alert-dot">{count}</span> : null}</button>
        <button type="button" className="vr-chrome-button vr-help-button" onClick={() => open({ kind: "help" })} aria-label="Emergency help"><Icon name="help" size={22} /></button>
      </div>
    </header>
    <nav className="vr-primary-tabs" aria-label="Sections">
      {TABS.map(t => <button type="button" key={t.route} onClick={() => go(t.route)} aria-label={t.label} aria-current={route === t.route ? "page" : undefined}><Icon name={t.icon} size={22} /><span>{t.route === "navigate" ? <><span className="vr-tab-full">Navigate</span><span className="vr-tab-short" aria-hidden="true">Nav</span></> : t.label}</span></button>)}
    </nav>
  </div>;
}

function View() {
  const { route } = useStore();
  switch(route) {
    case "plan": return <Plan />;
    case "guard": return <Guard />;
    case "navigate": return <Navigate />;
    case "health": return <Health />;
    case "guide": return <><div className="vr-utility-title"><Icon name="guide" size={26} /><div><h1>Your everyday guide</h1><p>Practical answers from your conditions and plans.</p></div></div><Guide /></>;
    case "more": return <><div className="vr-utility-title"><Icon name="sliders" size={26} /><div><h1>Data &amp; Power</h1><p>Your device, your settings, your sources.</p></div></div><More /></>;
    default: return <Today />;
  }
}

function Shell({ brand }: { brand: BrandText }) {
  const { theme, reducedMotion, route, saved } = useStore();
  return <div className="vy vy-reference" data-theme={theme} data-motion={reducedMotion ? "reduce" : "full"} data-route={route} data-design="reference-rebuild" data-text-scale={saved.settings.textScale}>
    <a className="vy-skip" href="#vy-main">Skip to content</a>
    <div className="vr-app"><Header brand={brand} /><main id="vy-main" className="vr-main" tabIndex={-1}><View /></main></div>
    <Sheets />
  </div>;
}

export default function VeyentraApp({ host, brand }: { host: Host; brand: BrandText }) {
  return <StoreProvider host={host}><Shell brand={brand} /></StoreProvider>;
}
