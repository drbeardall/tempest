/** Color math for the scenes. sRGB hex in, hex or rgba() out. */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const s = hex.replace("#", "");
  const n = s.length === 3 ? s.split("").map((c) => c + c).join("") : s;
  return [Number.parseInt(n.slice(0, 2), 16), Number.parseInt(n.slice(2, 4), 16), Number.parseInt(n.slice(4, 6), 16)];
}

export function rgbToHex(rgb: RGB): string {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
}

/** Mix in a gamma-aware way so dark-to-light blends don't go muddy. */
export function mix(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const out: RGB = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const x = ((A[i] as number) / 255) ** 2.2;
    const y = ((B[i] as number) / 255) ** 2.2;
    out[i] = (x + (y - x) * k) ** (1 / 2.2) * 255;
  }
  return rgbToHex(out);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.round(Math.max(0, Math.min(1, alpha)) * 1000) / 1000})`;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export const smoothstep = (lo: number, hi: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** Interpolate a color along keyframes [position, hex]. */
export function ramp(stops: [number, string][], x: number): string {
  const first = stops[0] as [number, string];
  const last = stops[stops.length - 1] as [number, string];
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1] as [number, string];
    const b = stops[i] as [number, string];
    if (x <= b[0]) return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
  }
  return last[1];
}

/** Deterministic PRNG (mulberry32) so a scene is the same every time for the same inputs. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 1-D fractal value noise in [0, 1]. */
export function noise1(seed: number): (x: number) => number {
  const r = rng(seed);
  const table = Array.from({ length: 256 }, () => r());
  const at = (i: number) => table[((i % 256) + 256) % 256] as number;
  const base = (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return at(i) + (at(i + 1) - at(i)) * u;
  };
  return (x: number) => (base(x) + base(x * 2.03 + 17) * 0.5 + base(x * 4.01 + 41) * 0.25) / 1.75;
}
