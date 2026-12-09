// Shared Tailwind materials: reflective rims, translucent tint, and depth.
// Text and nested controls keep simple fills rather than stacking glass filters.
const reflection =
  "bg-[linear-gradient(135deg,rgba(255,255,255,0.56)_0%,rgba(255,255,255,0.12)_38%,rgba(255,255,255,0)_60%,rgba(255,255,255,0.18)_100%)] dark:bg-[linear-gradient(135deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0.03)_38%,rgba(255,255,255,0)_60%,rgba(255,255,255,0.07)_100%)]";
const accessible =
  "[@media(prefers-reduced-transparency:reduce)]:bg-white [@media(prefers-reduced-transparency:reduce)]:bg-none [@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none dark:[@media(prefers-reduced-transparency:reduce)]:bg-zinc-900 contrast-more:bg-white contrast-more:bg-none contrast-more:border-zinc-500 dark:contrast-more:bg-zinc-950 dark:contrast-more:border-zinc-400";

export const cardGlass = `${reflection} ${accessible} bg-white/65 backdrop-blur-md backdrop-saturate-150 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.28),0_2px_5px_-2px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.95),inset_1px_0_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(255,255,255,0.3)] dark:bg-zinc-900/65 dark:shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.3),inset_1px_0_0_rgba(255,255,255,0.12),inset_0_-1px_0_rgba(255,255,255,0.06)]`;

export const panelGlass = `${reflection} ${accessible} border-white/80 bg-white/70 backdrop-blur-2xl backdrop-saturate-180 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.35),0_3px_10px_-3px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,1),inset_1px_0_0_rgba(255,255,255,0.6),inset_0_-1px_0_rgba(255,255,255,0.35)] dark:border-white/20 dark:bg-zinc-900/70 dark:shadow-[0_24px_64px_-18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.35),inset_1px_0_0_rgba(255,255,255,0.14),inset_0_-1px_0_rgba(255,255,255,0.06)]`;
