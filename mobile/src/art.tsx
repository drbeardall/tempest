/** Renders the shared vector art (VNode trees) with react-native-svg. */
import { createElement, memo, useMemo } from "react";
import type { ComponentType, ReactElement } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Polyline, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { ICON_STROKE, iconPaths } from "./core";
import type { Picture, VNode } from "./core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TAGS: Record<string, ComponentType<any>> = {
  g: G,
  path: Path,
  rect: Rect,
  circle: Circle,
  ellipse: Ellipse,
  line: Line,
  polygon: Polygon,
  polyline: Polyline,
  defs: Defs,
  linearGradient: LinearGradient,
  radialGradient: RadialGradient,
  stop: Stop,
  clipPath: ClipPath,
  text: SvgText,
};

function render(node: VNode, key: number): ReactElement | null {
  const Tag = TAGS[node.t];
  if (!Tag) return null;
  const props: Record<string, unknown> = { key };
  if (node.a) {
    for (const k of Object.keys(node.a)) {
      // "class" is a hook for web animation only.
      if (k !== "class") props[k] = node.a[k];
    }
  }
  const kids: (ReactElement | string | null)[] = node.c ? node.c.map(render) : [];
  if (node.x != null) kids.push(node.x);
  return createElement(Tag, props, ...kids);
}

export const Art = memo(function Art({ picture, style, cover, decorative }: { picture: Picture; style?: StyleProp<ViewStyle>; cover?: boolean; decorative?: boolean }) {
  const kids = useMemo(() => picture.nodes.map(render), [picture]);
  return (
    <Svg
      viewBox={`0 0 ${picture.width} ${picture.height}`}
      style={style}
      preserveAspectRatio={cover ? "xMidYMid slice" : "xMidYMid meet"}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : picture.alt}
    >
      {kids}
    </Svg>
  );
});

export function Icon({ name, size = 20, color }: { name: string; size?: number; color: string }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={ICON_STROKE} strokeLinecap="round" strokeLinejoin="round" accessible={false}>
      {iconPaths(name).map((d, i) => (
        <Path key={i} d={d} />
      ))}
    </Svg>
  );
}
