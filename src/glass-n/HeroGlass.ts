import { DirectionalLight, HemisphereLight, NoToneMapping, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import { smooth, warpMatrix, type WarpInput } from '../warp';
import { createBackdrop, type Letter } from './backdrop';
import { createGlassN } from './createGlassN';
import { createServiceObjects } from './serviceObjects';

/** Where the two Ns sit and how they turn. Sizes and offsets are easy to tune. */
const GLASS = {
  /** Height of each N as a share of screen width, and its limit as a share of screen height. */
  size: 0.125,
  sizeMobile: 0.27,
  maxHeight: 0.26,
  /**
   * letter  index of the title letter the N is attached to (-1 = the last one),
   *         or 'mark' for the place kept free above the lines on the right
   * x, y    offset from that letter, in N heights (y is down)
   * yaw     resting turn; turn = how far it swings from there, in radians
   */
  places: [
    { letter: -1, x: 0.36, y: 0.22, letterMobile: 6, xMobile: 1.15, yMobile: -0.32, yaw: 0.35, turn: 0.42, pace: 0.62 },
    { letter: 'mark', x: 0, y: 0, letterMobile: 'mark', xMobile: 0, yMobile: 0, yaw: -0.4, turn: 0.4, pace: 0.54 },
  ],
  /** The small N at the end of each service title: size and offset in N heights. */
  title: { size: 0.62, x: 0.16, y: -0.2 },
} as const;

const FOV = 20;

let lastScroll = -Infinity;
window.addEventListener('scroll', () => (lastScroll = performance.now()), { passive: true });

/** Waits while the visitor is scrolling, so setup never interrupts a scroll. */
function quiet() {
  if (performance.now() - lastScroll > 180) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let timer = 0;
    const done = () => {
      window.removeEventListener('scroll', wait);
      resolve();
    };
    const wait = () => {
      clearTimeout(timer);
      timer = window.setTimeout(done, 180);
    };
    window.addEventListener('scroll', wait, { passive: true });
    wait();
  });
}

export type HeroGlass = Awaited<ReturnType<typeof createHeroGlass>>;

/** A section as the stage measures it: its id and its letters, with their live curve. */
export interface Source {
  id: string;
  units: Letter[];
}

/**
 * Two glass Ns over the hero title, then one 3D object and a small N per service. The canvas is transparent; a hidden
 * copy of the page behind it lets the real letters bend and blur through.
 */
export async function createHeroGlass(host: HTMLElement) {
  await quiet();
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(0x000000, 0);
  // What shows through is blurred anyway, so half resolution looks the same.
  renderer.transmissionResolutionScale = 0.5;
  const canvas = renderer.domElement;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 60);

  const backdrop = createBackdrop(renderer);
  scene.add(backdrop.group);

  await quiet();
  const first = createGlassN(renderer);
  const objects = GLASS.places.map((place, i) => {
    const group = i === 0 ? first.group : first.copy();
    scene.add(group);
    return { group, place, u: 0, v: 0, m: [1, 0, 0, 1, 0, 0] };
  });

  await quiet();
  const services = await createServiceObjects(first.glass, first.env, async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await quiet();
  });
  const pieces = services.objects.map((object) => {
    const mark = first.copy();
    scene.add(object.group, mark);
    return { ...object, mark, at: -1, fit: 1, anchor: null as Letter | null, title: null as Letter | null };
  });
  const sun = new DirectionalLight('#fff4ec', 2.1);
  sun.position.set(-5, 9, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, new HemisphereLight('#ffffff', '#b9c4e6', 0.9));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  let W = 0;
  let H = 0;
  let size = 1;
  let measured = false;
  let born = -1;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  /** Read sizes and type styles. `sources[0]` is the hero. */
  function measure(width: number, height: number, sources: Source[]) {
    W = width;
    H = height;
    const mobile = W < 768;
    size = Math.min(W * (mobile ? GLASS.sizeMobile : GLASS.size), H * GLASS.maxHeight);

    // Drawn a little finer than the screen: the thin edges need it.
    renderer.setPixelRatio(mobile ? 2 : 1.5);
    renderer.setSize(W, H, false);
    // One unit is the height of an N, and z = 0 lies on the page.
    const half = Math.tan((FOV * Math.PI) / 360);
    camera.aspect = W / H;
    camera.position.z = H / size / (2 * half);
    camera.updateProjectionMatrix();

    const isMark = (l: Letter) => l.el.dataset.mark !== undefined;
    const inTitle = (l: Letter) => l.el.closest('.display') !== null;
    // Past the first screens only titles are ever behind the glass.
    backdrop.measure(W, H, sources.map(({ units }, i) => ({ units: units.filter((l) => (i < 2 ? !isMark(l) : inTitle(l))) })));
    measured = true;

    const mark = sources[0].units.find(isMark)!;
    const title = sources[0].units.filter(inTitle);
    for (const o of objects) {
      const p = o.place;
      const at = mobile ? p.letterMobile : p.letter;
      const anchor = at === 'mark' ? mark : title.at(at)!;
      o.u = anchor.u + (mobile ? p.xMobile : p.x) * size;
      o.v = anchor.v + (mobile ? p.yMobile : p.y) * size;
    }
    for (const piece of pieces) {
      piece.at = sources.findIndex((s) => s.id === piece.id);
      const units = sources[piece.at]?.units ?? [];
      piece.anchor = units.find(isMark) ?? null;
      piece.title = units.filter(inTitle).at(-1) ?? null;
      piece.fit = ((piece.anchor?.el.offsetHeight ?? 0) / size) * piece.zoom;
    }
    const view = sun.shadow.camera;
    view.top = (H / size) * 0.62;
    view.bottom = -view.top;
    view.right = Math.max(view.top, (W / size) * 0.55);
    view.left = -view.right;
    view.far = 40;
    view.updateProjectionMatrix();
  }

  /** Carry the Ns along the same curve as the words. */
  function follow(warp: WarpInput) {
    for (const o of objects) warpMatrix(o.u, o.v, warp, o.m);
  }

  /** Set the service objects on the same curve as the words of their section. */
  function placeServices(time: number, grow: number, opacities: number[], reaches: number[]) {
    pieces.forEach((o, i) => {
      const opacity = opacities[o.at] ?? 0;
      const shown = opacity > 0.004 && o.anchor !== null && o.title !== null;
      o.group.visible = o.mark.visible = shown;
      if (!shown) return;
      const reach = reaches[o.at];
      const near = grow * smooth(opacity * 1.6);

      const { u, v, m } = o.anchor!;
      const bob = Math.sin(time * 0.6 + i) * 0.02;
      o.group.position.set((u + m[4]) / size, -(v + m[5]) / size + bob, 0);
      o.group.rotation.set(
        o.pitch + reach * 0.5 + pointer.sy * 0.12,
        o.yaw + Math.sin(time * 0.4 + i) * o.swing + reach * 1.5 + pointer.sx * 0.2,
        -Math.atan2(m[1], m[0]),
      );
      o.group.scale.setScalar(Math.max(0.001, o.fit * near * Math.min(2, Math.hypot(m[0], m[1]))));
      o.tick(time, smooth(Math.abs(reach) / 0.75));

      const t = o.title!;
      const zoom = Math.min(1.9, Math.hypot(t.m[0], t.m[1]));
      const { size: k, x, y } = GLASS.title;
      o.mark.position.set((t.u + t.m[4]) / size + x * zoom, -(t.v + t.m[5]) / size + (-y + bob) * zoom, 0.6);
      o.mark.rotation.set(0.14 + pointer.sy * 0.16, 0.5 * Math.sin(time * 0.55 + i * 2) + reach * 2 + pointer.sx * 0.22, 0);
      o.mark.scale.setScalar(Math.max(0.001, k * near * zoom));
    });
  }

  function place(time: number, grow: number, opacity = 1) {
    for (const [i, o] of objects.entries()) {
      const { yaw, turn, pace } = o.place;
      const swing = Math.sin(time * pace + i * 2.1);
      o.group.rotation.set(
        0.14 + 0.06 * Math.sin(time * 0.5 + i) + pointer.sy * 0.16,
        yaw + turn * swing + pointer.sx * 0.22,
        0,
      );
      const bob = Math.sin(time * 0.7 + i * 1.7) * 0.018;
      o.group.position.set((o.u + o.m[4]) / size, -(o.v + o.m[5]) / size + bob, 0);
      o.group.scale.setScalar(Math.max(0.001, grow * smooth(opacity * 1.6) * Math.min(1.9, Math.hypot(o.m[0], o.m[1]))));
      o.group.visible = opacity > 0.004;
    }
  }

  let last = 0;
  let hidden = false;
  /** Draw one frame. One opacity and distance per section; nothing in view skips all work. */
  function frame(time: number, opacities: number[], reaches: number[]) {
    if (!measured) return;
    if (opacities[0] <= 0.004 && !pieces.some((o) => opacities[o.at] > 0.004)) {
      if (!hidden) canvas.style.visibility = 'hidden';
      hidden = true;
      return;
    }
    if (hidden) canvas.style.visibility = '';
    hidden = false;
    if (born < 0) born = time;
    const ease = 1 - Math.exp(-Math.min(0.05, time - last) * 4);
    last = time;
    pointer.sx += (pointer.x - pointer.sx) * ease;
    pointer.sy += (pointer.y - pointer.sy) * ease;
    const grow = smooth((time - born) / 0.7);
    place(time, grow, opacities[0]);
    placeServices(time, grow, opacities, reaches);
    renderer.render(scene, camera);
  }

  /** A single motionless picture, for reduced motion. */
  function still() {
    place(0, 1);
    placeServices(0, 1, [], []);
    renderer.render(scene, camera);
  }

  // Prepare every material now, so nothing is left to compile during a scroll.
  // Tiny, and in front of the camera: anything out of view would be skipped.
  camera.position.z = 20;
  objects.forEach((o) => o.group.scale.setScalar(0.001));
  pieces.forEach((o) => {
    o.group.scale.setScalar(0.001);
    o.mark.scale.setScalar(0.001);
  });
  await renderer.compileAsync(scene, camera);
  // Glass draws what is behind it to a texture, which needs its own version of each material.
  const texture = new WebGLRenderTarget(4, 4);
  renderer.setRenderTarget(texture);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  await compiled;
  texture.dispose();
  await quiet();
  renderer.render(scene, camera);
  host.append(canvas);
  canvas.dataset.ready = '';

  return {
    measure,
    paint: backdrop.update,
    follow,
    frame,
    still,
    dispose() {
      window.removeEventListener('pointermove', onPointer);
      services.dispose();
      first.dispose();
      backdrop.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

// While developing, any change to the glass shows up in the open page at once.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
