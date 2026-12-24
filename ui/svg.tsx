"use client";

/** Renders the shared vector art (VNode trees) as inline SVG. */
import { createElement, memo, useMemo } from "react";
import type { CSSProperties, ReactElement } from "react";
import { ICON_STROKE, iconPaths } from "./core.ts";
import type { Picture, VNode } from "./core.ts";

function render(node: VNode, key: number): ReactElement {
  const props: Record<string, unknown> = { key };
  if (node.a) {
    for (const k of Object.keys(node.a)) props[k === "class" ? "className" : k] = node.a[k];
  }
  const kids: (ReactElement | string)[] = node.c ? node.c.map(render) : [];
  if (node.x != null) kids.push(node.x);
  return createElement(node.t, props, ...kids);
}

export const Art = memo(function Art({ picture, className, style, decorative }: { picture: Picture; className?: string; style?: CSSProperties; decorative?: boolean }) {
  const kids = useMemo(() => picture.nodes.map(render), [picture]);
  return (
    <svg
      viewBox={`0 0 ${picture.width} ${picture.height}`}
      className={className}
      style={style}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : picture.alt}
      aria-hidden={decorative ? true : undefined}
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
    >
      {kids}
    </svg>
  );
});

export function Icon({ name, size = 20, className, title }: { name: string; size?: number; className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className ? `vy-icon ${className}` : "vy-icon"}
      fill="none"
      stroke="currentColor"
      strokeWidth={ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {iconPaths(name).map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
