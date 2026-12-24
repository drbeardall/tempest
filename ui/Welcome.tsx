"use client";

/**
 * The first thing a new person sees: the owner's hiker at sunset, the name, the promise, and what
 * the app will and will not do. It is shown once, and Settings can show it again.
 *
 * It is a screen of its own, not a dialog over the app: nothing else is on the page until the
 * person chooses to start, so there is nothing behind it to trap focus away from.
 */
import { useState } from "react";
import { Piece, Scene } from "./kit.tsx";
import { useStore } from "./store.tsx";
import { Icon } from "./svg.tsx";

const PROMISES: { badge: string; title: string; text: string }[] = [
  { badge: "badge-guard", title: "Official alerts, word for word", text: "Warnings are shown as issued. Nothing is softened or averaged away." },
  { badge: "badge-plan", title: "A plan for the day and the trail", text: "What to wear and carry, how long it will take, and how much water to bring." },
  { badge: "badge-health", title: "Health notes that stay with you", text: "Check-ins and readings are kept on this device." },
  { badge: "badge-help", title: "Help within one tap", text: "Call 911, read out where you are, and follow first steps while you wait." },
];

export function Welcome({ name: product, tagline }: { name: string; tagline: string }) {
  const { saved, patch, host } = useStore();
  const [name, setName] = useState(saved.name);
  const start = () => {
    patch({ welcomed: true, name: name.trim().slice(0, 40) });
    window.scrollTo(0, 0);
  };

  return (
    <main className="vy-welcome" aria-labelledby="vy-welcome-title">
      <Scene name="hiker-tall" wide="hiker-hood" className="vy-welcome-img" alt="" />
      <form
        className="vy-welcome-body"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the same screens run in the static preview, which has no Next image loader */}
        <img className="vy-welcome-mark" src={host.asset("scenes/mark.webp")} alt="" width={132} height={54} draggable={false} onError={(e) => (e.currentTarget.hidden = true)} />
        <h1 id="vy-welcome-title">{product}</h1>
        <p className="vy-welcome-tag">{tagline}</p>

        <ul className="vy-welcome-list">
          {PROMISES.map((p) => (
            <li key={p.badge}>
              <Piece name={p.badge} size={44} />
              <span>
                <strong>{p.title}</strong>
                <small>{p.text}</small>
              </span>
            </li>
          ))}
        </ul>

        <div className="vy-welcome-form">
          <label htmlFor="vy-welcome-name">
            What should {product} call you?
            <span id="vy-welcome-name-h">Optional. It stays on this device.</span>
          </label>
          <div className="vy-input">
            <input id="vy-welcome-name" type="text" autoComplete="given-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-describedby="vy-welcome-name-h" />
          </div>
        </div>

        {/* the way in stays in reach at the foot of the screen however short the window is */}
        <div className="vy-welcome-bar">
          <button type="submit" className="vy-welcome-go">
            Get started
            <Icon name="chevron-right" size={20} />
          </button>
        </div>

        <p className="vy-welcome-fine">
          {product} works from public forecasts and official notices. It cannot see everything: a gap is shown as a gap, and nothing here is ever called safe. It is not a medical device. In an emergency, call 911.
        </p>
      </form>
    </main>
  );
}
