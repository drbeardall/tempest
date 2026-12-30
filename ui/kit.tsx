"use client";

/** Small building blocks shared by every screen. */
import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ACTION_LABEL, REFERENCE_BOARD_SIZE, REFERENCE_SCENES, SCENE_ALT, evidence } from "./core.ts";
import type { Action, Diagram, SceneKey } from "./core.ts";
import { Art, Icon } from "./svg.tsx";
import { useStore } from "./store.tsx";

export type Tone = "neutral" | "notice" | "caution" | "danger" | "unknown";

export const ACTION_TONE: Record<Action, Tone> = {
  none: "neutral",
  prepare: "notice",
  "cannot-assess": "unknown",
  "extra-caution": "caution",
  "change-time-or-route": "caution",
  avoid: "danger",
  "stop-and-assess": "danger",
  "urgent-help": "danger",
  emergency: "danger",
};

const ACTION_ICON: Record<Action, string> = {
  none: "check",
  prepare: "bag",
  "cannot-assess": "info",
  "extra-caution": "alert",
  "change-time-or-route": "clock",
  avoid: "close",
  "stop-and-assess": "hand",
  "urgent-help": "phone",
  emergency: "phone",
};

/** The action a finding asks for. Always words and an icon, never color alone. */
export function ActionTag({ action, short }: { action: Action; short?: string }) {
  return (
    <span className={`vy-tag vy-tone-${ACTION_TONE[action]}`}>
      <Icon name={ACTION_ICON[action]} size={14} />
      {short ?? ACTION_LABEL[action]}
    </span>
  );
}

export function ToneTag({ tone, icon, children }: { tone: Tone; icon?: string; children: ReactNode }) {
  return (
    <span className={`vy-tag vy-tone-${tone}`}>
      {icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </span>
  );
}

/** The icon that goes with a card, found from its title so every screen gets one without asking. */
const SECTION_ICON: [RegExp, string, Hue][] = [
  [/^what to wear/i, "coat", "gold"],
  [/^best times/i, "clock", "green"],
  [/^conditions/i, "sliders", "teal"],
  [/^the days ahead/i, "today", "blue"],
  [/^what was checked|data sources/i, "check", "teal"],
  [/^the route/i, "hike", "gold"],
  [/^when/i, "clock", "blue"],
  [/^the forecast/i, "partly", "blue"],
  [/^water to carry|^fluids/i, "bottle", "blue"],
  [/^pack/i, "bag", "green"],
  [/^official alerts/i, "alert", "coral"],
  [/^air/i, "lungs", "green"],
  [/^coast/i, "wave", "blue"],
  [/^water quality/i, "drop", "teal"],
  [/^at home/i, "home", "gold"],
  [/^field cards/i, "first-aid", "coral"],
  [/^lost/i, "hand", "coral"],
  [/^where you are/i, "pin", "gold"],
  [/^compass/i, "compass", "gold"],
  [/^direction/i, "navigate", "blue"],
  [/^check in/i, "send", "teal"],
  [/battery/i, "battery", "green"],
  [/railroad/i, "train", "gold"],
  [/signal/i, "map", "teal"],
  [/^how are you feeling/i, "heart", "coral"],
  [/^blood pressure/i, "heart", "coral"],
  [/^glucose/i, "glucose", "violet"],
  [/^ask about/i, "guide", "gold"],
  [/guide will/i, "guard", "teal"],
  [/^appearance/i, "sun", "gold"],
  [/^about you/i, "user", "teal"],
  [/^your data/i, "lock", "green"],
  [/^what this app/i, "info", "blue"],
  [/sources|evidence|rules/i, "book", "teal"],
];

export function Section({ title, aside, children, id, lead, banner }: { title: string; aside?: ReactNode; children: ReactNode; id?: string; lead?: ReactNode; banner?: SceneKey }) {
  const found = SECTION_ICON.find(([re]) => re.test(title));
  return (
    <section className="vy-section" id={id} aria-label={title}>
      {banner ? (
        <div className="vy-banner">
          <Scene name={banner} alt={SCENE_ALT[banner]} />
        </div>
      ) : null}
      <header className="vy-section-head">
        {found ? <IconTile icon={found[1]} hue={found[2]} /> : null}
        <h2>{title}</h2>
        {aside ? <div className="vy-section-aside">{aside}</div> : null}
      </header>
      {lead ? <p className="vy-lead">{lead}</p> : null}
      {children}
    </section>
  );
}

export function Row({
  icon,
  title,
  detail,
  trailing,
  onClick,
  tone,
  children,
}: {
  icon?: string;
  title: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  tone?: Tone;
  children?: ReactNode;
}) {
  const body = (
    <>
      {icon ? (
        <span className={`vy-row-icon${tone ? ` vy-tone-${tone}` : ""}`}>
          <Icon name={icon} size={22} />
        </span>
      ) : null}
      <span className="vy-row-body">
        <span className="vy-row-title">{title}</span>
        {detail ? <span className="vy-row-detail">{detail}</span> : null}
        {children}
      </span>
      {trailing ? <span className="vy-row-trail">{trailing}</span> : null}
      {onClick ? <Icon name="chevron-right" size={18} className="vy-row-chev" /> : null}
    </>
  );
  return onClick ? (
    <button type="button" className="vy-row vy-row-btn" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="vy-row">{body}</div>
  );
}

export function Chips<T extends string | number>({ label, options, value, onChange, wrap }: { label: string; options: { value: T; label: string; icon?: string }[]; value: T; onChange: (v: T) => void; wrap?: boolean }) {
  return (
    <div className={`vy-chips${wrap ? " vy-chips-wrap" : ""}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className="vy-chip" onClick={() => onChange(o.value)}>
          {o.icon ? <Icon name={o.icon} size={18} /> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, detail, checked, onChange }: { label: string; detail?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <label className="vy-toggle" htmlFor={id}>
      <span className="vy-row-body">
        <span className="vy-row-title">{label}</span>
        {detail ? <span className="vy-row-detail">{detail}</span> : null}
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="vy-switch" aria-hidden="true" />
    </label>
  );
}

export function Button({
  children,
  onClick,
  kind = "quiet",
  icon,
  disabled,
  type = "button",
  full,
  label,
}: {
  children?: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "quiet" | "danger" | "ghost";
  icon?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  full?: boolean;
  label?: string;
}) {
  return (
    <button type={type} className={`vy-btn vy-btn-${kind}${full ? " vy-btn-full" : ""}`} onClick={onClick} disabled={disabled} aria-label={label}>
      {icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

/** A number field with a unit. The value is kept as text so partial input never jumps. */
export function NumberField({ label, value, onChange, unit, step = "any", min, max, hint, width }: { label: string; value: string; onChange: (v: string) => void; unit?: string; step?: string; min?: number; max?: number; hint?: string; width?: number }) {
  const id = useId();
  return (
    <div className="vy-field" style={width ? { maxWidth: `${width}rem` } : undefined}>
      <label htmlFor={id}>{label}</label>
      <div className="vy-input">
        <input id={id} inputMode="decimal" type="number" step={step} min={min} max={max} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />
        {unit ? <span className="vy-unit">{unit}</span> : null}
      </div>
      {hint ? (
        <span className="vy-hint" id={`${id}-h`}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export function Sheet({ title, onClose, children, tone, wide }: { title: string; onClose: () => void; children: ReactNode; tone?: Tone; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    }
    return () => {
      if (d.open && typeof d.close === "function") d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`vy-sheet${tone ? ` vy-sheet-${tone}` : ""}${wide ? " vy-sheet-wide" : ""}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="vy-sheet-inner">
        <header className="vy-sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="vy-iconbtn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="vy-sheet-body">{children}</div>
      </div>
    </dialog>
  );
}

/** A provenance line: what kind of data this is, who it is from, and how old. */
export function SourceNote({ text, state, icon = "clock" }: { text: string; state?: "fresh" | "aging" | "stale"; icon?: string }) {
  return (
    <p className={`vy-source${state === "stale" ? " vy-source-stale" : ""}`}>
      <Icon name={state === "stale" ? "alert" : icon} size={14} />
      <span>
        {text}
        {state === "stale" ? " · out of date" : ""}
      </span>
    </p>
  );
}

/** "Why" links: opens the evidence behind a recommendation. */
export function Sources({ ids, title = "Where this comes from" }: { ids: string[]; title?: string }) {
  const { open } = useStore();
  const known = ids.filter((id) => evidence(id));
  if (!known.length) return null;
  return (
    <button type="button" className="vy-link" onClick={() => open({ kind: "evidence", ids: known, title })}>
      <Icon name="book" size={14} />
      {known.length === 1 ? "Source" : `${known.length} sources`}
    </button>
  );
}

/** A safety diagram with its caption list. The captions say everything the picture does. */
export function Figure({ diagram, compact }: { diagram: Diagram; compact?: boolean }) {
  return (
    <figure className={`vy-figure${compact ? " vy-figure-compact" : ""}`}>
      <Art picture={diagram} className="vy-figure-art" />
      <figcaption>
        <strong>{diagram.title}</strong>
        <ol>
          {diagram.captions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <Sources ids={diagram.sourceIds} />
      </figcaption>
    </figure>
  );
}

export function Empty({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="vy-empty">
      <Icon name={icon} size={28} />
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

export function Callout({ tone, icon, title, children }: { tone: Tone; icon: string; title: string; children?: ReactNode }) {
  return (
    <div className={`vy-callout vy-tone-${tone}`} role={tone === "danger" ? "alert" : undefined}>
      <Icon name={icon} size={22} />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  );
}

export function List({ items, ordered }: { items: string[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className="vy-list">
      {items.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </Tag>
  );
}

export function KeyValue({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="vy-kv">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}


/**
 * One of the pictures in public/scenes. It fades in once it has loaded, over whatever
 * is behind it, and steps aside if it cannot load. `wide` names a second picture for
 * wide frames. Pass `alt` only where the picture says something the words beside it do not.
 */
export function Scene({ name, wide, alt = "", className, position, onReady, onFail }: { name: SceneKey; wide?: SceneKey; alt?: string; className?: string; position?: string; onReady?: () => void; onFail?: () => void }) {
  const { host } = useStore();
  const [state, setState] = useState<"loading" | "in" | "failed">("loading");
  if (state === "failed") return null;
  const crop = REFERENCE_SCENES[name];
  if (crop) {
    const renderCrop = (key: SceneKey, responsiveClass: string) => {
      const region = REFERENCE_SCENES[key] ?? crop;
      return <svg className={responsiveClass} viewBox={`${region.x} ${region.y} ${region.width} ${region.height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <image href={host.asset(`scenes/reference-board-${region.board}.png`)} x="0" y="0" width={REFERENCE_BOARD_SIZE.width} height={REFERENCE_BOARD_SIZE.height}
          onLoad={() => { setState("in"); onReady?.(); }} onError={() => { setState("failed"); onFail?.(); }} />
      </svg>;
    };
    const responsive = wide && wide !== name && REFERENCE_SCENES[wide];
    return <span className={`vy-scene vr-original-scene is-in${className ? ` ${className}` : ""}`} role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
      {renderCrop(name, responsive ? "vr-original-narrow" : "vr-original-only")}
      {responsive ? renderCrop(wide, "vr-original-wide") : null}
    </span>;
  }
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- the same screens run in the static preview, which has no Next image loader
    <img
      className={wide && wide !== name ? undefined : `vy-scene${state === "in" ? " is-in" : ""}${className ? ` ${className}` : ""}`}
      src={host.asset(`scenes/${name}.webp`)}
      alt={alt}
      decoding="async"
      draggable={false}
      style={position ? { objectPosition: position } : undefined}
      onLoad={() => {
        setState("in");
        onReady?.();
      }}
      onError={() => {
        setState("failed");
        onFail?.();
      }}
    />
  );
  if (!wide || wide === name) return img;
  return (
    <picture className={`vy-scene${state === "in" ? " is-in" : ""}${className ? ` ${className}` : ""}`}>
      <source media="(min-width: 48rem)" srcSet={host.asset(`scenes/${wide}.webp`)} />
      {img}
    </picture>
  );
}

export type Hue = "teal" | "gold" | "coral" | "green" | "violet" | "blue";

/**
 * The owner's own gold line icons, lifted from the design boards, stand in for the drawn icon of the
 * same thing. They are gold on clear, so they are used on the dark theme only.
 */
const GLYPHS: Record<string, string> = {
  coat: "glyph-coat",
  umbrella: "glyph-umbrella",
  sunglasses: "glyph-sunglasses",
  bottle: "glyph-bottle",
  compass: "glyph-compass",
  "life-jacket": "glyph-lifejacket",
};

/**
 * One of the small pieces of board art in public/scenes: a badge, a painted item or a line glyph.
 * Decoration beside its label. If it cannot load, the fallback (usually the drawn icon) stands in,
 * so no screen depends on a picture arriving.
 */
export function Piece({ name, size, className, fallback = null }: { name: string; size: number; className?: string; fallback?: ReactNode }) {
  const { host } = useStore();
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  // --s carries the size into CSS, where a host page's reset (`img { height: auto }`) cannot undo it and a context can still override it
  // eslint-disable-next-line @next/next/no-img-element -- the same screens run in the static preview, which has no Next image loader
  return <img className={`vy-piece${className ? ` ${className}` : ""}`} src={host.asset(`scenes/${name}.webp`)} alt="" width={size} height={size} style={{ "--s": `${size}px` } as CSSProperties} draggable={false} decoding="async" onError={() => setFailed(true)} />;
}

/** An icon in a small lit square, the way the design boards draw them. */
export function IconTile({ icon, hue = "teal", size = 22, off = false }: { icon: string; hue?: Hue; size?: number; off?: boolean }) {
  const { theme } = useStore();
  const art = theme === "dark" && hue !== "coral" && !off ? GLYPHS[icon] : undefined;
  return (
    <span className={`vy-itile vy-hue-${hue}${art ? " has-art" : ""}${off ? " is-off" : ""}`} aria-hidden="true">
      {art ? <Piece name={art} size={Math.round(size * 1.45)} fallback={<Icon name={icon} size={size} />} /> : <Icon name={icon} size={size} />}
    </span>
  );
}

/** A choice shown as one of the owner's pictures with its name on it. */
export function PicCard({ scene, title, detail, on, onLabel, onClick }: { scene: SceneKey; title: string; detail: string; on?: boolean; onLabel?: string; onClick: () => void }) {
  return (
    <button type="button" className={`vy-pic${on ? " is-on" : ""}`} data-scene={scene} onClick={onClick} aria-pressed={on ? true : undefined}>
      <Scene name={scene} className="vy-pic-img" alt="" />
      <span className="vy-pic-text">
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
      {on && onLabel ? (
        <span className="vy-pic-on">
          <Icon name="check" size={14} />
          {onLabel}
        </span>
      ) : null}
    </button>
  );
}

/** The picture and title at the top of a screen. */
export function PageHead({ title, lead, scene, icon, hue = "gold", children }: { title: string; lead?: ReactNode; scene?: SceneKey; icon?: string; hue?: Hue; children?: ReactNode }) {
  return (
    <header className={`vy-head${scene ? " has-scene" : ""}`} data-scene={scene}>
      {scene ? <Scene name={scene} className="vy-head-img" alt={SCENE_ALT[scene]} /> : null}
      <div className="vy-head-text">
        {icon ? <IconTile icon={icon} hue={hue} size={24} /> : null}
        <div>
          <h1>{title}</h1>
          {lead ? <p>{lead}</p> : null}
        </div>
      </div>
      {children}
    </header>
  );
}

/** One reading at a glance: what it is, the value, and a plain word for it. */
export function Tile({ icon, label, value, sub, tone, hue = "teal", onClick }: { icon: string; label: string; value: ReactNode; sub?: ReactNode; tone?: Tone; hue?: Hue; onClick?: () => void }) {
  const body = (
    <>
      <span className="vy-tile-icon">
        <Icon name={icon} size={24} />
      </span>
      <span className="vy-tile-label">{label}</span>
      <strong className="vy-tile-value">{value}</strong>
      {sub ? <span className="vy-tile-sub">{sub}</span> : null}
    </>
  );
  const cls = `vy-tile vy-hue-${hue}${tone ? ` vy-tone-${tone}` : ""}`;
  return onClick ? (
    <button type="button" className={cls} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** A large coloured button for one of the things people come here to do. */
export function ActionTile({ icon, badge, label, sub, hue, onClick }: { icon: string; badge?: string; label: string; sub?: string; hue: Hue; onClick: () => void }) {
  return (
    <button type="button" className={`vy-act vy-hue-${hue}`} onClick={onClick}>
      {badge ? <Piece name={badge} size={54} className="vy-act-badge" fallback={<Icon name={icon} size={28} />} /> : <Icon name={icon} size={28} />}
      <strong>{label}</strong>
      {sub ? <small>{sub}</small> : null}
    </button>
  );
}
