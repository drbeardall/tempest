"use client";

/**
 * Veyentra shell: a rail on wide screens, a tab bar on phones, and a header with the
 * wordmark, the Guide, alerts and Help. Help is one tap from everywhere.
 */
import { useMemo } from "react";
import type { CSSProperties } from "react";
import { scenePhoto } from "./core.ts";
import { PageHead } from "./kit.tsx";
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

export interface BrandText {
  displayName: string;
  tagline: string;
  descriptor: string;
}

const TABS: { route: Route; label: string; icon: string }[] = [
  { route: "today", label: "Today", icon: "today" },
  { route: "plan", label: "Plan", icon: "plan" },
  { route: "guard", label: "Guard", icon: "guard" },
  { route: "navigate", label: "Navigate", icon: "navigate" },
  { route: "health", label: "Health", icon: "health" },
];

/** The owner's app icon, used as the mark beside the wordmark. */
function Mark({ size = 30 }: { size?: number }) {
  const { host } = useStore();
  // eslint-disable-next-line @next/next/no-img-element -- the same screens run in the static preview, which has no Next image loader
  return <img className="vy-mark" src={host.asset("scenes/icon.webp")} alt="" width={size} height={size} draggable={false} />;
}

function TopBar({ brand }: { brand: BrandText }) {
  const { route, go, open, today } = useStore();
  const count = today.tray.active.length + today.tray.upcoming.length;
  return (
    <header className="vy-top">
      <button type="button" className="vy-topbtn vy-top-menu" onClick={() => go("more")} aria-label="Menu: settings, your data and sources" aria-current={route === "more" ? "page" : undefined}>
        <Icon name="menu" size={22} />
      </button>
      <button type="button" className="vy-wordmark" onClick={() => go("today")} aria-label={`${brand.displayName}: go to Today`}>
        <Mark size={30} />
        <span>{brand.displayName}</span>
      </button>
      <div className="vy-top-actions">
        <button type="button" className="vy-topbtn vy-top-ask" onClick={() => go("guide")} aria-label="Ask the Guide" aria-current={route === "guide" ? "page" : undefined}>
          <Icon name="guide" size={21} />
        </button>
        <button type="button" className="vy-topbtn" onClick={() => go("guard")} aria-label={count ? `${count} official ${count === 1 ? "alert" : "alerts"}. Open Guard` : "Alerts and advisories: open Guard"}>
          <Icon name="bell" size={21} />
          {count ? <span className="vy-badge">{count}</span> : null}
        </button>
        <button type="button" className="vy-help" onClick={() => open({ kind: "help" })}>
          <Icon name="help" size={18} />
          <span>Help</span>
        </button>
      </div>
    </header>
  );
}

function Rail({ brand }: { brand: BrandText }) {
  const { route, go, open } = useStore();
  const item = (r: Route, label: string, icon: string) => (
    <button key={r} type="button" className="vy-rail-item" aria-current={route === r ? "page" : undefined} onClick={() => go(r)}>
      <Icon name={icon} size={20} />
      {label}
    </button>
  );
  return (
    <nav className="vy-rail" aria-label="Sections">
      <button type="button" className="vy-rail-brand" onClick={() => go("today")} aria-label={`${brand.displayName}: go to Today`}>
        <Mark size={40} />
        <strong>{brand.displayName}</strong>
        <span>{brand.tagline}</span>
      </button>
      <div className="vy-rail-items">
        {TABS.map((t) => item(t.route, t.label, t.icon))}
        <hr />
        {item("guide", "Ask the Guide", "guide")}
        {item("more", "Settings and sources", "sliders")}
      </div>
      <button type="button" className="vy-btn vy-btn-danger vy-btn-full" onClick={() => open({ kind: "help" })}>
        <Icon name="help" size={18} />
        Emergency help
      </button>
    </nav>
  );
}

function TabBar() {
  const { route, go } = useStore();
  return (
    <nav className="vy-tabs" aria-label="Sections">
      {TABS.map((t) => (
        <button key={t.route} type="button" aria-current={route === t.route ? "page" : undefined} onClick={() => go(t.route)}>
          <span className="vy-tab-icon">
            <Icon name={t.icon} size={22} />
          </span>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** The picture and title above every screen but Today, which has its own. */
function Head() {
  const { route, place, today } = useStore();
  const sky = today.sky;
  const now = useMemo(
    () => scenePhoto({ terrain: place.terrain, elevation: sky.elevation, cloud: sky.cloud, precip: sky.precip, fog: sky.fog, thunder: sky.thunder, haze: sky.haze, waveM: sky.waveM }),
    [place.terrain, sky.elevation, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.waveM],
  );
  switch (route) {
    case "plan":
      return <PageHead title="Trail planner" lead="Time, daylight, water to carry and a packing list for one outing." scene="trail-peak" icon="plan" />;
    case "guard":
      return (
        <PageHead
          title="Safety and alerts"
          lead={`Official alerts, air, water${place.coastal ? ", the coast" : ""} and home, each on its own. Showing ${place.name}.`}
          scene={now.key === "hiker-ridge" ? "rock-valley" : now.wide}
          grade={now.grade}
          icon="guard"
        />
      );
    case "navigate":
      return <PageHead title="Navigate" lead="A compass, your position, and what to do if you are not sure where you are." scene="range" icon="compass" />;
    case "health":
      return <PageHead title="My health check-in" lead="How you feel and your own readings, kept on this device." scene="sunset-hood" icon="heart" />;
    case "guide":
      return <PageHead title="Ask the Guide" lead="Answers built from the rules and sources in this app. It says so when it does not know." scene="hiker-tall" icon="guide" />;
    case "more":
      return <PageHead title="Settings and sources" lead="Appearance, your data, and the evidence behind every rule." icon="sliders" hue="teal" />;
    default:
      return null;
  }
}

function View() {
  const { route } = useStore();
  switch (route) {
    case "plan":
      return <Plan />;
    case "guard":
      return <Guard />;
    case "navigate":
      return <Navigate />;
    case "health":
      return <Health />;
    case "guide":
      return <Guide />;
    case "more":
      return <More />;
    default:
      return <Today />;
  }
}

function Shell({ brand }: { brand: BrandText }) {
  const { theme, reducedMotion, route, host } = useStore();
  const backdrop = { "--vy-brand-img": `url("${host.asset("scenes/hiker-tall.webp")}")` } as CSSProperties;
  return (
    <div className="vy" data-theme={theme} data-motion={reducedMotion ? "reduce" : "full"} data-route={route} style={backdrop}>
      <a className="vy-skip" href="#vy-main">
        Skip to content
      </a>
      <Rail brand={brand} />
      <div className="vy-frame">
        <TopBar brand={brand} />
        <main id="vy-main" className="vy-main" tabIndex={-1}>
          <Head />
          <View />
        </main>
      </div>
      <TabBar />
      <Sheets />
    </div>
  );
}

export default function VeyentraApp({ host, brand }: { host: Host; brand: BrandText }) {
  return (
    <StoreProvider host={host}>
      <Shell brand={brand} />
    </StoreProvider>
  );
}
