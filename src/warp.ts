import { MOTION } from './scenes';

export interface WarpInput {
  /** Distance of the scene from its reading position, px. */
  travel: number;
  width: number;
  height: number;
  originX: number;
  tilt: number;
  /** Smoothed scroll speed, roughly -1 to 1. */
  velocity: number;
  /** Row bow multiplier. */
  bend: number;
  /** 0 = scene is perfectly flat at rest, 1 = curve always visible. */
  rest: number;
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Projects a point of the flat layout (px from screen centre) onto the curved surface. */
function project(u: number, v: number, w: WarpInput, amount: number, out: [number, number]) {
  const { height: H, width: W } = w;
  const R = MOTION.curveRadius * H;
  const f = MOTION.perspective * H;
  const s = v + w.travel;
  const reach = w.travel / H;

  // Roll over the curve. Past ~63 degrees carry on straight along the tangent.
  const max = 1.1;
  const a = Math.min(Math.abs(s) / R, max);
  const rest = Math.max(0, Math.abs(s) - max * R);
  const dir = s < 0 ? -1 : 1;
  let y = dir * (R * Math.sin(a) + rest * Math.cos(max));
  let z = dir * (R * (1 - Math.cos(a)) + rest * Math.sin(max));
  z *= (dir < 0 ? MOTION.depthIn : MOTION.depthOut);

  // Bow the row: its ends wrap forward around the viewer.
  const bow = (u * u) / (W * 0.5);
  z += bow * MOTION.rowBend * Math.min(1, Math.abs(reach)) * w.bend;
  y += bow * (MOTION.rowBend * 0.55 * reach + MOTION.velocityBend * w.velocity) * w.bend;

  // Tilt.
  const roll = (-MOTION.roll * Math.PI * w.tilt * Math.max(-1, Math.min(1, reach))) / 180;
  const x = u * Math.cos(roll) - y * Math.sin(roll);
  y = u * Math.sin(roll) + y * Math.cos(roll);

  // Perspective from the scene's own zoom origin. Never let z reach the lens.
  const k = f / (f - Math.min(z, f * 0.8));
  const ox = w.originX * W * 0.5;
  const px = ox + (x - ox) * k;
  const py = y * k;

  out[0] = u + (px - u) * amount;
  out[1] = s + (py - s) * amount;
}

const c: [number, number] = [0, 0];
const dx: [number, number] = [0, 0];
const dy: [number, number] = [0, 0];

/**
 * CSS matrix that places one letter (centred at u, v) on the curve. Each letter
 * is small, so a 2D matrix matches the 3D surface while keeping glyphs as real
 * vector text: they are redrawn at their final size and never go soft.
 * `out` receives the same matrix as numbers.
 */
export function warpMatrix(u: number, v: number, w: WarpInput, out: number[] = []): string {
  const amount = w.rest + (1 - w.rest) * smooth(Math.abs(w.travel) / (w.height * 0.4));
  project(u, v, w, amount, c);
  project(u + 1, v, w, amount, dx);
  project(u, v + 1, w, amount, dy);
  out[0] = dx[0] - c[0];
  out[1] = dx[1] - c[1];
  out[2] = dy[0] - c[0];
  out[3] = dy[1] - c[1];
  out[4] = c[0] - u;
  out[5] = c[1] - v;
  // The tiny offset stops the browser snapping slow-moving text to whole pixels.
  return `matrix(${(dx[0] - c[0]).toFixed(5)},${(dx[1] - c[1] + 0.00002).toFixed(5)},${(dy[0] - c[0]).toFixed(5)},${(dy[1] - c[1]).toFixed(5)},${(c[0] - u).toFixed(3)},${(c[1] - v).toFixed(3)})`;
}

export { smooth };
