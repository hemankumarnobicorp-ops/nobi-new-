/**
 * The page background: soft pools of light that drift with the scroll.
 * Shared by the page (as CSS) and by the glass (as a shader), so what shows
 * through the Ns always matches what is around them.
 */
export const AMBIENT = {
  base: '#c2d1ee',
  /** Painted in order. x, y: centre; rx, ry: size, as shares of the oversized layer. */
  pools: [
    { color: '#f7ddd6', x: 0.76, y: 0.72, rx: 0.32, ry: 0.28 },
    { color: '#f4dedd', x: 0.32, y: 0.74, rx: 0.3, ry: 0.3 },
    { color: '#fbe6dc', x: 0.6, y: 0.33, rx: 0.26, ry: 0.28 },
    // Deeper blue behind the glass, so its bright edges stand out.
    { color: '#a6bcea', x: 0.49, y: 0.56, rx: 0.23, ry: 0.3 },
  ],
} as const;

const pct = (n: number) => `${+(n * 100).toFixed(2)}%`;

/** A soft S-shaped falloff (smoothstep) instead of CSS's hard-centred cone. */
const soft = (c: string) => [`${c} 0%`, `${c}d8 25%`, `${c}80 50%`, `${c}28 75%`, `${c}00 100%`].join(', ');

/** CSS paints the first layer on top, so the pools are listed in reverse. */
export const ambientCss = [
  ...[...AMBIENT.pools]
    .reverse()
    .map((o) => `radial-gradient(${pct(o.rx)} ${pct(o.ry)} at ${pct(o.x)} ${pct(o.y)}, ${soft(o.color)})`),
  AMBIENT.base,
].join(', ');
