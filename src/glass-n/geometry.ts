import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';

/**
 * The Nobi N, traced from the logo. Units are logo pixels, y down.
 * Two bent strokes, each the other turned by half a turn, and a dot.
 */
const LOGO = {
  centre: [182, 175.5],
  height: 297,
  stroke: 16,
  strokes: [
    [[228, 182], [84, 35], [84, 316], [150, 249]],
    [[136, 169], [280, 316], [280, 35], [214, 102]],
  ],
  dot: { at: [182, 52], radius: 14 },
} as const;

const UNIT = 1 / LOGO.height;
const toLocal = (p: readonly [number, number]) =>
  new Vector2((p[0] - LOGO.centre[0]) * UNIT, (LOGO.centre[1] - p[1]) * UNIT);

interface OutlinePoint {
  p: Vector2;
  n: Vector2;
}

const ARC_STEPS = 20;

/**
 * Outline of a stroke with round ends, round outer corners and sharp inner
 * ones, counter-clockwise. The point count never depends on the radius, so
 * outlines of different radii can be joined into a bevel.
 */
function outline(path: Vector2[], radius: number): OutlinePoint[] {
  const out: OutlinePoint[] = [];
  const arc = (c: Vector2, from: Vector2, sweep: number) => {
    const start = Math.atan2(from.y, from.x);
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = start + (sweep * i) / ARC_STEPS;
      const n = new Vector2(Math.cos(a), Math.sin(a));
      out.push({ p: c.clone().addScaledVector(n, radius), n });
    }
  };
  // Right-hand side of the path, then back along the other side.
  const walk = (pts: Vector2[]) => {
    for (let i = 1; i < pts.length; i++) {
      const d = pts[i].clone().sub(pts[i - 1]).normalize();
      const n = new Vector2(d.y, -d.x);
      if (i === pts.length - 1) {
        arc(pts[i], n, Math.PI);
        return;
      }
      const e = pts[i + 1].clone().sub(pts[i]).normalize();
      const m = new Vector2(e.y, -e.x);
      const turn = Math.atan2(d.cross(e), d.dot(e));
      if (turn > 0) {
        arc(pts[i], n, turn);
      } else {
        const p = pts[i].clone().addScaledVector(n.clone().add(m), radius / (1 + n.dot(m)));
        out.push({ p, n }, { p: p.clone(), n: m });
      }
    }
  };
  walk(path);
  walk([...path].reverse());
  return out;
}

/** A full circle, in the same form as a stroke outline. */
function circle(centre: Vector2, radius: number, steps = 64): OutlinePoint[] {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    const n = new Vector2(Math.cos(a), Math.sin(a));
    return { p: centre.clone().addScaledVector(n, radius), n };
  });
}

/**
 * Solid slabs centred on z = 0. Flat faces stay perfectly flat and only the
 * bevels curve, which is what makes glass edges catch light.
 */
function slabs(shapes: ((inset: number) => OutlinePoint[])[], depth: number, bevel: number, bevelSteps = 5) {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];

  // Profile from the back face, around the side, to the front face.
  const profile: { inset: number; z: number; tilt: number }[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= bevelSteps; i++) {
      const k = side < 0 ? 1 - i / bevelSteps : i / bevelSteps;
      const tilt = (side * k * Math.PI) / 2;
      profile.push({
        inset: bevel * (1 - Math.cos(tilt)),
        z: side * (depth / 2 - bevel) + bevel * Math.sin(tilt),
        tilt,
      });
    }
  }

  for (const shape of shapes) {
    const base = position.length / 3;
    let count = 0;
    for (const ring of profile) {
      const points = shape(ring.inset);
      count = points.length;
      for (const { p, n } of points) {
        position.push(p.x, p.y, ring.z);
        normal.push(n.x * Math.cos(ring.tilt), n.y * Math.cos(ring.tilt), Math.sin(ring.tilt));
      }
    }
    for (let r = 0; r < profile.length - 1; r++) {
      for (let i = 0; i < count; i++) {
        const a = base + r * count + i;
        const b = base + r * count + ((i + 1) % count);
        index.push(a, b, b + count, a, b + count, a + count);
      }
    }

    const face = shape(bevel).map((o) => o.p);
    const triangles = ShapeUtils.triangulateShape(face, []);
    for (const side of [-1, 1]) {
      const start = position.length / 3;
      for (const p of face) {
        position.push(p.x, p.y, (side * depth) / 2);
        normal.push(0, 0, side);
      }
      for (const [a, b, c] of triangles) {
        if (side > 0) index.push(start + a, start + b, start + c);
        else index.push(start + a, start + c, start + b);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** The N, one unit tall. `weight` scales the stroke: 1 is the logo's own. */
export function createNGeometry(depth: number, bevel: number, weight = 1): BufferGeometry {
  const radius = (LOGO.stroke / 2) * UNIT * weight;
  return slabs(
    LOGO.strokes.map((stroke) => {
      const path = stroke.map(toLocal);
      return (inset: number) => outline(path, radius - inset);
    }),
    depth,
    bevel,
  );
}

/** The dot: a flat round disc in its place above the N. */
export function createDotGeometry(depth: number, bevel: number, weight = 1): BufferGeometry {
  const centre = toLocal(LOGO.dot.at);
  const radius = LOGO.dot.radius * UNIT * weight;
  return slabs([(inset) => circle(centre, radius - inset)], depth, bevel);
}
