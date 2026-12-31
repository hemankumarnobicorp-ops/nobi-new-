import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNGeometry } from './geometry';

/** The one palette every object shares. */
export const COLORS = {
  coral: '#f0492a',
  teal: '#12586f',
  cobalt: '#2f5fe0',
  navy: '#101a33',
  cream: '#f4efe9',
} as const;

export interface ServiceObject {
  /** Fits a box about 1 unit tall, centred on the origin. */
  group: Group;
  /** `open` is 0 while the section is read and 1 while it travels. */
  tick(time: number, open: number): void;
}

interface Kit {
  glass: Material;
  metal: Material;
  paint: Record<keyof typeof COLORS, Material>;
}

type Place = [number, number, number];

function add(parent: Group, geometry: BufferGeometry, material: Material, at: Place = [0, 0, 0]) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  // Glass lets light through, so it throws no shadow.
  const clear = (material as MeshPhysicalMaterial).transmission > 0;
  mesh.castShadow = !clear;
  mesh.receiveShadow = !clear;
  parent.add(mesh);
  return mesh;
}

const block = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 5, r);

/** Keeps the front and back perfectly flat and rounds everything between them. */
function smoothSides(geometry: BufferGeometry, depth: number) {
  const p = geometry.getAttribute('position');
  const n = geometry.getAttribute('normal');
  const sums = new Map<string, Vector3>();
  const sides: [number, string][] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    if (a.z === b.z && b.z === c.z && Math.abs(Math.abs(a.z) - depth / 2) < 1e-5) continue;
    const keys = [a, b, c].map((v) => `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`);
    const face = b.sub(a).cross(c.sub(a));
    keys.forEach((key, k) => {
      const sum = sums.get(key);
      if (sum) sum.add(face);
      else sums.set(key, face.clone());
      sides.push([i + k, key]);
    });
  }
  sums.forEach((v) => v.normalize());
  for (const [i, key] of sides) {
    const v = sums.get(key)!;
    n.setXYZ(i, v.x, v.y, v.z);
  }
}

function extrude(shape: Shape, depth: number, bevel: number) {
  const raw = new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 20,
  });
  raw.translate(0, 0, -depth / 2 + bevel);
  smoothSides(raw, depth);
  return raw;
}

function roundRect<T extends Path>(path: T, w: number, h: number, r: number, x = 0, y = 0) {
  const l = x - w / 2;
  const b = y - h / 2;
  path.moveTo(l + r, b);
  path.lineTo(l + w - r, b);
  path.absarc(l + w - r, b + r, r, -Math.PI / 2, 0);
  path.lineTo(l + w, b + h - r);
  path.absarc(l + w - r, b + h - r, r, 0, Math.PI / 2);
  path.lineTo(l + r, b + h);
  path.absarc(l + r, b + h - r, r, Math.PI / 2, Math.PI);
  path.lineTo(l, b + r);
  path.absarc(l + r, b + r, r, Math.PI, Math.PI * 1.5);
  return path;
}

const plate = (w: number, h: number, r: number, depth: number, bevel = 0.01) =>
  extrude(roundRect(new Shape(), w, h, r), depth, bevel);

/** Business Development shows the Metal Rubics cube (see Scene.tsx), so only its title N is drawn here. */
const titleOnly = (): ServiceObject => ({ group: new Group(), tick() {} });

/** Branding Solutions: a fan of colour cards carrying the Nobi N. */
function swatches(kit: Kit): ServiceObject {
  const group = new Group();
  const { coral, teal, cobalt, navy, cream } = kit.paint;
  const skins = [navy, teal, cobalt, coral, kit.glass];
  const card = plate(0.4, 1.02, 0.07, 0.045, 0.012);
  const fan = new Group();
  fan.position.y = -0.46;
  group.add(fan);
  const cards = skins.map((skin, i) => {
    const pivot = new Group();
    pivot.position.z = (i - 2) * 0.062;
    add(pivot, card, skin, [0, 0.43, 0]);
    if (skin === coral) {
      const mark = add(pivot, createNGeometry(0.03, 0.006, 1.5), cream, [0, 0.72, 0.03]);
      mark.scale.setScalar(0.3);
    } else if (skin !== kit.glass) {
      add(pivot, plate(0.22, 0.022, 0.01, 0.012, 0.003), cream, [0, 0.8, 0.025]);
    }
    fan.add(pivot);
    return pivot;
  });
  const pin = add(fan, new CylinderGeometry(0.045, 0.045, 0.36, 40), kit.metal);
  pin.rotation.x = Math.PI / 2;
  return {
    group,
    tick(time, open) {
      const spread = 0.35 * (1 - open * 0.8) + Math.sin(time * 0.6) * 0.015;
      cards.forEach((c, i) => (c.rotation.z = (2 - i) * spread));
    },
  };
}

/** Digital Marketing: a phone with a post, a like and a message lifting off it. */
function phone(kit: Kit): ServiceObject {
  const group = new Group();
  const { coral, teal, cobalt, navy, cream } = kit.paint;
  add(group, plate(0.56, 1.1, 0.09, 0.08, 0.018), navy);
  add(group, plate(0.5, 1.04, 0.065, 0.012, 0.003), cobalt, [0, 0, 0.042]);
  add(group, plate(0.15, 0.028, 0.013, 0.01, 0.002), navy, [0, 0.47, 0.052]);

  const post = new Group();
  add(post, plate(0.42, 0.4, 0.05, 0.03, 0.008), cream);
  const disc = add(post, new CylinderGeometry(0.095, 0.095, 0.03, 48), coral, [0, 0, 0.025]);
  disc.rotation.x = Math.PI / 2;
  const arrow = new Shape();
  arrow.moveTo(-0.03, -0.045);
  arrow.lineTo(0.05, 0);
  arrow.lineTo(-0.03, 0.045);
  add(post, extrude(arrow, 0.016, 0.003), cream, [0, 0, 0.046]);
  group.add(post);

  [0.36, 0.26].forEach((w, i) =>
    add(group, plate(w, 0.045, 0.02, 0.014, 0.004), i ? teal : cream, [(w - 0.42) / 2, -0.2 - i * 0.085, 0.052]),
  );

  const heart = new Shape();
  heart.moveTo(0, -0.15);
  heart.bezierCurveTo(-0.24, 0.02, -0.16, 0.19, 0, 0.085);
  heart.bezierCurveTo(0.16, 0.19, 0.24, 0.02, 0, -0.15);
  const like = add(group, extrude(heart, 0.1, 0.034), coral);

  const speech = roundRect(new Shape(), 0.42, 0.26, 0.1);
  const bubble = new Group();
  add(bubble, extrude(speech, 0.09, 0.03), kit.glass);
  [-1, 0, 1].forEach((i) => add(bubble, new SphereGeometry(0.026, 20, 14), navy, [i * 0.088, 0, -0.08]));
  group.add(bubble);
  return {
    group,
    tick(time, open) {
      post.position.set(0, 0.16, 0.1 + open * 0.3);
      like.position.set(-0.36 - open * 0.18, -0.3 + Math.sin(time * 1.1) * 0.025, 0.24 + open * 0.2);
      like.rotation.set(0, Math.sin(time * 0.8) * 0.35, 0.2);
      bubble.position.set(0.37 + open * 0.2, 0.3 + Math.sin(time * 0.9 + 2) * 0.025, 0.3 + open * 0.25);
      bubble.rotation.z = -0.06 + Math.sin(time * 0.7) * 0.03;
    },
  };
}

/** Event Management: a microphone in a glass halo with confetti around it. */
function microphone(kit: Kit): ServiceObject {
  const group = new Group();
  const { coral, teal, cobalt, navy, cream } = kit.paint;
  const mic = new Group();
  mic.rotation.z = -0.42;
  group.add(mic);

  const R = 0.215;
  add(mic, new SphereGeometry(R * 0.95, 40, 28), navy, [0, 0.36, 0]);
  const wires: BufferGeometry[] = [];
  for (let i = -4; i <= 4; i++) {
    const a = (i / 5) * (Math.PI / 2);
    const ring = new TorusGeometry(R * Math.cos(a), 0.0065, 8, 56);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, R * Math.sin(a), 0);
    wires.push(ring);
  }
  for (let i = 0; i < 10; i++) {
    const ring = new TorusGeometry(R, 0.0065, 8, 64);
    ring.rotateY((i / 10) * Math.PI);
    wires.push(ring);
  }
  add(mic, mergeGeometries(wires)!, kit.metal, [0, 0.36, 0]);
  wires.forEach((w) => w.dispose());
  add(mic, new TorusGeometry(R * 1.01, 0.027, 16, 64), coral, [0, 0.36, 0]).rotation.x = Math.PI / 2;
  add(mic, new CylinderGeometry(0.145, 0.125, 0.09, 56), kit.metal, [0, 0.13, 0]);
  add(mic, new CylinderGeometry(0.122, 0.078, 0.62, 56), teal, [0, -0.22, 0]);
  add(mic, new CylinderGeometry(0.08, 0.08, 0.05, 56), coral, [0, -0.55, 0]);
  add(mic, block(0.045, 0.11, 0.03, 0.013), cream, [0, -0.06, 0.112]);

  const halo = add(group, new TorusGeometry(0.47, 0.045, 28, 110), kit.glass);

  const skins = [coral, cobalt, cream, teal];
  const strip = plate(0.085, 0.045, 0.012, 0.014, 0.004);
  const round = new CylinderGeometry(0.03, 0.03, 0.014, 28);
  const bits = Array.from({ length: 16 }, (_, i) => {
    const a = i * 2.4;
    const far = 0.47 + ((i * 7) % 5) * 0.055;
    const mesh = add(group, i % 3 ? strip : round, skins[i % 4]);
    return { mesh, x: Math.cos(a) * far * 1.18, y: Math.sin(a) * far, z: Math.sin(i * 1.7) * 0.3, turn: i };
  });
  return {
    group,
    tick(time, open) {
      mic.rotation.y = Math.sin(time * 0.5) * 0.3;
      halo.rotation.set(1.18 + Math.sin(time * 0.45) * 0.14, 0.32 + Math.cos(time * 0.4) * 0.12, 0);
      const burst = 1 + open * 0.55;
      for (const b of bits) {
        b.mesh.position.set(b.x * burst, b.y * burst + Math.sin(time * 0.8 + b.turn) * 0.03, b.z);
        b.mesh.rotation.set(time * 0.5 + b.turn, time * 0.35 + b.turn * 2, b.turn);
      }
    },
  };
}

/** Interior Design & Fabrication: a small furnished corner that assembles itself. */
function room(kit: Kit): ServiceObject {
  const group = new Group();
  const { coral, teal, cobalt, navy, cream } = kit.paint;
  const floor = -0.42;
  add(group, block(1.06, 0.05, 1.06, 0.02), cream, [0, floor - 0.025, 0]);

  const wall = (window: boolean) => {
    const shape = roundRect(new Shape(), 1.06, 0.86, 0.02);
    if (window) shape.holes.push(roundRect(new Path(), 0.4, 0.4, 0.03, 0.12, 0.08));
    return extrude(shape, 0.045, 0.006);
  };
  const back = add(group, wall(false), teal, [0, 0, -0.51]);
  const side = add(group, wall(true), cream);
  side.rotation.y = Math.PI / 2;
  const pane = add(group, plate(0.42, 0.42, 0.03, 0.03, 0.008), kit.glass);
  pane.rotation.y = Math.PI / 2;

  const art = new Group();
  add(art, plate(0.3, 0.24, 0.02, 0.025, 0.006), cream);
  add(art, new SphereGeometry(0.06, 28, 20), coral, [-0.05, 0.01, 0.01]).scale.z = 0.25;
  add(art, plate(0.1, 0.13, 0.01, 0.014, 0.003), cobalt, [0.07, -0.02, 0.014]);
  group.add(art);

  const rug = add(group, new CylinderGeometry(0.36, 0.36, 0.014, 72), cobalt, [0.08, floor + 0.008, 0.12]);

  const sofa = new Group();
  add(sofa, block(0.6, 0.13, 0.3, 0.045), coral, [0, 0.125, 0]);
  add(sofa, block(0.6, 0.3, 0.11, 0.045), coral, [0, 0.21, -0.125]);
  add(sofa, block(0.1, 0.22, 0.31, 0.042), coral, [-0.3, 0.15, 0]);
  add(sofa, block(0.1, 0.22, 0.31, 0.042), coral, [0.3, 0.15, 0]);
  add(sofa, block(0.15, 0.15, 0.06, 0.028), cream, [-0.15, 0.25, -0.035]).rotation.set(-0.25, 0, 0.12);
  const leg = new CylinderGeometry(0.014, 0.01, 0.07, 16);
  for (const x of [-0.28, 0.28]) for (const z of [-0.12, 0.12]) add(sofa, leg, navy, [x, 0.03, z]);
  group.add(sofa);

  const lamp = new Group();
  add(lamp, new CylinderGeometry(0.075, 0.075, 0.015, 40), navy, [0, 0.01, 0]);
  add(lamp, new CylinderGeometry(0.009, 0.009, 0.55, 16), navy, [0, 0.28, 0]);
  add(lamp, new CylinderGeometry(0.06, 0.12, 0.14, 48), cream, [0, 0.58, 0]);
  group.add(lamp);

  const table = new Group();
  add(table, new CylinderGeometry(0.14, 0.14, 0.03, 56), kit.glass, [0, 0.15, 0]);
  add(table, new CylinderGeometry(0.02, 0.055, 0.13, 32), navy, [0, 0.07, 0]);
  add(table, new SphereGeometry(0.038, 28, 20), coral, [0.03, 0.2, 0]);
  group.add(table);
  return {
    group,
    tick(time, open) {
      // The pieces drop into place as the section settles.
      back.position.z = -0.51 - open * 0.2;
      side.position.set(-0.51 - open * 0.2, 0, 0);
      pane.position.set(-0.5 - open * 0.35, 0.08, -0.12);
      art.position.set(0.16, 0.2 + open * 0.2, -0.47);
      rug.position.y = floor + 0.008 + open * 0.05;
      sofa.position.set(0.06, floor + open * 0.32, -0.24);
      lamp.position.set(-0.36, floor + open * 0.5, -0.32);
      table.position.set(0.16, floor + open * 0.22 + Math.sin(time) * 0.002, 0.24);
    },
  };
}

/** Which object belongs to which section, and the angle it is seen from. */
const BUILD: Record<string, { make: (kit: Kit) => ServiceObject; pitch: number; yaw: number; swing: number; zoom: number }> = {
  'business-development': { make: titleOnly, pitch: 0, yaw: 0, swing: 0, zoom: 1 },
  'branding-solutions': { make: swatches, pitch: 0.12, yaw: -0.3, swing: 0.24, zoom: 0.9 },
  'digital-marketing': { make: phone, pitch: 0.12, yaw: 0.5, swing: 0.2, zoom: 0.92 },
  'event-management': { make: microphone, pitch: 0.1, yaw: 0.2, swing: 0.28, zoom: 0.84 },
  'interior-design': { make: room, pitch: 0.5, yaw: -0.74, swing: 0.13, zoom: 0.76 },
};

/** `pause` is awaited between objects, so building them never holds up the page. */
export async function createServiceObjects(glass: Material, env: Texture, pause: () => Promise<void>) {
  const paint = (color: string) =>
    new MeshPhysicalMaterial({
      color,
      roughness: 0.38,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
      envMap: env,
      envMapIntensity: 0.62,
    });
  const kit: Kit = {
    glass,
    metal: new MeshPhysicalMaterial({ color: '#dbe3f0', metalness: 1, roughness: 0.2, envMap: env, envMapIntensity: 1.1 }),
    paint: Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, paint(c)])) as unknown as Kit['paint'],
  };
  const objects: (ServiceObject & { id: string } & Omit<(typeof BUILD)[string], 'make'>)[] = [];
  for (const [id, { make, ...view }] of Object.entries(BUILD)) {
    objects.push({ id, ...view, ...make(kit) });
    await pause();
  }
  return {
    objects,
    dispose() {
      for (const o of objects) {
        o.group.removeFromParent();
        o.group.traverse((m) => (m as Mesh).geometry?.dispose());
      }
      kit.metal.dispose();
      Object.values(kit.paint).forEach((m) => m.dispose());
    },
  };
}
