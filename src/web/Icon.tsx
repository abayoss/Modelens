import type { CSSProperties } from "react";

const paths = {
  brand: ["M3 5h5v14H3V5Z", "M16 5h5v14h-5V5Z", "m8 8 4 5 4-5", "M4.5 8h2m-2 3h2m11-3h2m-2 3h2"],
  database: [
    "M20 6c0 2.2-3.6 4-8 4S4 8.2 4 6s3.6-4 8-4 8 1.8 8 4Z",
    "M4 6v12c0 2.2 3.6 4 8 4s8-1.8 8-4V6",
    "M4 12c0 2.2 3.6 4 8 4s8-1.8 8-4",
  ],
  search: ["M21 21l-5-5", "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"],
  layers: ["m12 3 10 6-10 6L2 9l10-6Z", "m2 13 10 6 10-6", "m2 17 10 6 10-6"],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  chevron: ["m9 5 7 7-7 7"],
  close: ["m6 6 12 12", "M6 18 18 6"],
  focus: [
    "M8 3H3v5",
    "M16 3h5v5",
    "M21 16v5h-5",
    "M3 16v5h5",
    "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  ],
  grid: ["M3 3h7v7H3V3Z", "M14 3h7v7h-7V3Z", "M3 14h7v7H3v-7Z", "M14 14h7v7h-7v-7Z"],
  download: ["M12 3v12", "m7 10 5 5 5-5", "M4 16v5h16v-5"],
  plus: ["M12 5v14", "M5 12h14"],
  minus: ["M5 12h14"],
  link: [
    "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2",
    "M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  ],
  sun: [
    "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  ],
  moon: ["M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z"],
  monitor: ["M3 3h18v13H3V3Z", "M12 16v5", "M8 21h8"],
  key: ["M14 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z", "m12 10 9 11", "m17 16 3-3", "m15 13 3-3"],
  panel: ["M3 4h18v16H3V4Z", "M9 4v16"],
  check: ["m5 12 4 4L19 6"],
  menu: ["M4 6h16M4 12h16M4 18h16"],
  info: ["M12 11v6", "M12 7h.01", "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z"],
} as const;
export type IconName = keyof typeof paths;
export function Icon({
  name,
  className = "size-4",
  style,
}: { name: IconName; className?: string; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
    >
      {paths[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
