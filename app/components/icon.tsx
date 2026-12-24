import type { CSSProperties } from "react";
const paths: Record<string, string[]> = {
  sun: [
    "M12 3V1m0 22v-2M3 12H1m22 0h-2M4.2 4.2 2.8 2.8m18.4 18.4-1.4-1.4M4.2 19.8l-1.4 1.4M21.2 2.8l-1.4 1.4",
    "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  ],
  today: [
    "M3 11a6 6 0 0 1 11-3",
    "M8 4V2m-5 4L1 4m14 0 2-2",
    "M6 19a4 4 0 1 1 0-8 5.5 5.5 0 0 1 10.5-1A4.5 4.5 0 1 1 18 19Z",
  ],
  plan: [
    "M4 6a2 2 0 1 1 4 0 2 2 0 0 1-4 0m12 12a2 2 0 1 1 4 0 2 2 0 0 1-4 0",
    "M8 6h9a4 4 0 0 1 0 8H7a4 4 0 0 0 0 8h6",
  ],
  guard: ["m12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6Z", "m8 12 3 3 5-6"],
  health: [
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
    "M3 12h5l2-4 3 8 2-4h6",
  ],
  history: ["M3 11a9 9 0 1 1 2 7", "M3 3v8h8", "M12 7v5l4 2"],
  guide: [
    "m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z",
    "m20 1 .8 2.2L23 4l-2.2.8L20 7l-.8-2.2L17 4l2.2-.8Z",
  ],
  settings: [
    "M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z",
    "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  ],
  map: ["m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z", "M9 3v16m6-14v16"],
  pin: [
    "M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0Z",
    "M14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  ],
  bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9", "M9 21h6"],
  arrow: ["M4 12h16m-6-6 6 6-6 6"],
  check: ["m5 12 4 4L19 6"],
  close: ["m6 6 12 12M6 18 18 6"],
  droplet: ["M12 2S4 11 4 15a8 8 0 0 0 16 0c0-4-8-13-8-13Z"],
  wind: ["M3 7h12a3 3 0 1 0-3-3M2 12h18a3 3 0 1 1-3 3M3 17h7a3 3 0 1 1-3 3"],
  rain: [
    "M6 14a4 4 0 1 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 1 9",
    "m8 3-1 4m5-4-1 4m5-4-1 4",
  ],
  coat: ["m8 3 4 2 4-2 5 5-3 3-2-2v12H8V9l-2 2-3-3Z", "M12 5v16"],
  eye: [
    "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z",
    "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  ],
  shoe: ["M4 5h5v7l5 2h5a3 3 0 0 1 3 3v3H2v-6Z", "M2 17h20"],
  phone: [
    "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z",
    "M10 18h4",
  ],
  compass: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "m16 8-3 5-5 3 3-5Z"],
  download: ["M12 2v13m-5-5 5 5 5-5", "M4 16v5h16v-5"],
  refresh: [
    "M21 6v6h-6",
    "M3 18v-6h6",
    "M5 7a8 8 0 0 1 13-2l3 7M3 12l3 7a8 8 0 0 0 13-2",
  ],
  external: ["M14 3h7v7m0-7-11 11", "M10 3H3v18h18v-7"],
  warning: ["m12 3 10 18H2Z", "M12 9v5m0 3v.2"],
  clock: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "M12 7v5l3 2"],
  menu: ["M4 6h16M4 12h16M4 18h16"],
  moon: ["M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"],
  mountain: ["m1 20 8-14 5 9 3-5 6 10Z", "m6 11 3 2 3-2"],
  traffic: ["m5 11 2-6h10l2 6", "M3 11h18v8H3Zm2 8v3m14-3v3M6 14h2m8 0h2"],
  search: ["M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0", "m15 15 6 6"],
  lock: ["M6 10V7a6 6 0 0 1 12 0v3", "M4 10h16v12H4Zm8 5v3"],
  calendar: ["M3 5h18v16H3ZM7 2v6m10-6v6M3 11h18"],
  info: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "M12 11v6m0-10v.2"],
};
export default function Icon({
  name,
  size = 22,
  style,
  className = "",
}: {
  name: string;
  size?: number;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(paths[name] || paths.info).map((d, i) => (
        <path d={d} key={i} />
      ))}
    </svg>
  );
}
