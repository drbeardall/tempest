"use client";

/**
 * Veyentra shell: a rail on wide screens, a tab bar on phones, a header with the
 * place, Ask and Help, and the current view. Help is one tap from everywhere.
 */
import { useMemo } from "react";
import { MARK_ON_DARK, MARK_ON_LIGHT, brandMark } from "./core.ts";
import type { Host } from "./host.ts";
import { Sheets } from "./sheets.tsx";
import { StoreProvider, useStore } from "./store.tsx";
import type { Route } from "./store.tsx";
import { Art, Icon } from "./svg.tsx";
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

const TITLES: Record<Route, string> = { today: "Today", plan: "Plan", guard: "Guard", navigate: "Navigate", health: "Health", guide: "Guide", more: "Settings" };

function Mark({ size = 30 }: { size?: number }) {
  const { theme, route } = useStore();
  const onDark = theme === "dark" || route === "today";
  const picture = useMemo(() => brandMark(onDark ? MARK_ON_DARK : MARK_ON_LIGHT), [onDark]);
  return <Art picture={picture} decorative style={{ width: size, height: size }} />;
}

function TopBar({ brand }: { brand: BrandText }) {
  const { route, go, open, place, worldStatus } = useStore();
  return (
    <header className={`vy-top${route === "today" ? " vy-top-over" : ""}`}>
      <button type="button" className="vy-place" onClick={() => open({ kind: "place" })} aria-label={`Place: ${place.name}. Change place`}>
        <span className="vy-place-mark">
          <Mark size={28} />
        </span>
        <span className="vy-place-text">
          <span className="vy-place-name">{route === "today" ? place.name : TITLES[route]}</span>
          <span className="vy-place-sub">{route === "today" ? (worldStatus === "demo" ? "Demo scenario" : (place.region ?? brand.displayName)) : place.name}</span>
        </span>
        <Icon name="chevron-down" size={16} />
      </button>
      <div className="vy-top-actions">
        <button type="button" className="vy-pill" onClick={() => go("guide")} aria-current={route === "guide" ? "page" : undefined}>
          <Icon name="guide" size={18} />
          <span>Ask</span>
        </button>
        <button type="button" className="vy-pill vy-pill-help" onClick={() => open({ kind: "help" })}>
          <Icon name="help" size={18} />
          <span>Help</span>
        </button>
        <button type="button" className="vy-pill vy-pill-icon" onClick={() => go("more")} aria-label="Settings and sources" aria-current={route === "more" ? "page" : undefined}>
          <Icon name="sliders" size={18} />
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
      <div className="vy-rail-brand">
        <Mark size={38} />
        <div>
          <strong>{brand.displayName}</strong>
          <span>{brand.tagline}</span>
        </div>
      </div>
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
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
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
  const { theme, reducedMotion, route } = useStore();
  return (
    <div className="vy" data-theme={theme} data-motion={reducedMotion ? "reduce" : "full"} data-route={route}>
      <a className="vy-skip" href="#vy-main">
        Skip to content
      </a>
      <Rail brand={brand} />
      <div className="vy-frame">
        <TopBar brand={brand} />
        <main id="vy-main" className="vy-main" tabIndex={-1}>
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
