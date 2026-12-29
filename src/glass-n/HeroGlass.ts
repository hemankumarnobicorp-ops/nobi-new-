import { NoToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { smooth, warpMatrix, type WarpInput } from '../warp';
import { createBackdrop, type Letter } from './backdrop';
import { createGlassN } from './createGlassN';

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
    { letter: -1, x: 0.36, y: 0.22, letterMobile: 6, xMobile: 0.75, yMobile: 0.05, yaw: 0.35, turn: 0.42, pace: 0.62 },
    { letter: 'mark', x: 0, y: 0, letterMobile: 'mark', xMobile: 0, yMobile: 0, yaw: -0.4, turn: 0.4, pace: 0.54 },
  ],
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

/**
 * Two small glass Ns over the hero title. The canvas is transparent; a hidden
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
  function measure(width: number, height: number, sources: { units: Letter[] }[]) {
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
    backdrop.measure(W, H, sources.map(({ units }) => ({ units: units.filter((l) => !isMark(l)) })));
    measured = true;

    const mark = sources[0].units.find(isMark)!;
    const title = sources[0].units.filter((l) => l.el.closest('.display'));
    for (const o of objects) {
      const p = o.place;
      const at = mobile ? p.letterMobile : p.letter;
      const anchor = at === 'mark' ? mark : title.at(at)!;
      o.u = anchor.u + (mobile ? p.xMobile : p.x) * size;
      o.v = anchor.v + (mobile ? p.yMobile : p.y) * size;
    }
  }

  /** Carry the Ns along the same curve as the words. */
  function follow(warp: WarpInput) {
    for (const o of objects) warpMatrix(o.u, o.v, warp, o.m);
  }

  function place(time: number, grow: number) {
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
      o.group.scale.setScalar(Math.max(0.001, grow * Math.min(1.9, Math.hypot(o.m[0], o.m[1]))));
    }
  }

  let last = 0;
  let hidden = false;
  /** Draw one frame. `opacity` 0 skips all work. */
  function frame(time: number, opacity: number) {
    if (!measured) return;
    if (opacity <= 0) {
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
    place(time, smooth((time - born) / 0.7));
    canvas.style.opacity = opacity.toFixed(3);
    renderer.render(scene, camera);
  }

  /** A single motionless picture, for reduced motion. */
  function still() {
    place(0, 1);
    renderer.render(scene, camera);
  }

  // Compile before showing anything, so the first scroll never stutters.
  await renderer.compileAsync(scene, camera);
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
      first.dispose();
      backdrop.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

// While developing, any change to the glass shows up in the open page at once.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
