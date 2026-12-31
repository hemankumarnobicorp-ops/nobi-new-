import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  MOTION,
  SCENES,
  SCROLL_HINT,
  buildSchedule,
  type NavGroup,
  type SceneConfig,
  type SceneStates,
} from '../scenes';
import { smooth, warpMatrix, type WarpInput } from '../warp';
import { ambientCss } from '../ambient';
import type { HeroGlass } from '../glass-n/HeroGlass';
import { Navbar } from './Navbar';
import { Scene } from './Scene';
import { ContactSection } from './ContactSection';

gsap.registerPlugin(ScrollTrigger);

/** Starts downloading straight away, alongside the page itself. */
const glassModule = import('../glass-n/HeroGlass');
glassModule.catch(() => undefined);

type StageScene = Exclude<SceneConfig, { kind: 'contact' }>;
const STAGE_SCENES = SCENES.filter((s): s is StageScene => s.kind !== 'contact');
const LAST = SCENES.length - 1;

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

interface Unit {
  el: HTMLElement;
  /** Centre of the unit in the flat layout, px from the screen centre. */
  u: number;
  v: number;
  row: number;
  /** Part of a big title, which bends more than running text. */
  title: boolean;
  /** How curved it stays while being read. */
  rest: number;
  /** Current warp matrix, for the glass to draw the same letter. */
  m: number[];
}

interface Track {
  config: SceneConfig;
  el: HTMLElement;
  units: Unit[];
  rows: number;
  /** Words of a statement, which sharpen in sequence. */
  words: HTMLElement[];
  /** Height of the text block, px. */
  size: number;
  /** Position on the strip, px. */
  at: number;
  shown: boolean;
}

/** How curved big titles stay while being read. Small text sits flat. */
const REST: Record<SceneConfig['kind'], number> = { hero: 0.6, service: 0.45, about: 0, contact: 0 };

export function ZoomStage({ statesRef }: { statesRef: RefObject<SceneStates> }) {
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const mobile = useMedia(`(max-width: ${MOTION.mobileBreakpoint - 0.02}px)`);
  const { timings, total } = buildSchedule(mobile);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const objectsRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [active, setActive] = useState<NavGroup>('home');
  const [tucked, setTucked] = useState(false);

  const navigate = useCallback(
    (id: string) => {
      const stage = stageRef.current;
      const i = SCENES.findIndex((s) => s.id === id);
      if (reduced || !stage || !lenisRef.current) {
        document.getElementById(id)?.scrollIntoView();
        return;
      }
      const t = timings[i];
      const vh = i === 0 ? 0 : i === LAST ? total : (t.holdStart + t.holdEnd) / 2;
      const y = (vh * stage.clientHeight) / 100;
      const screens = Math.abs(y - window.scrollY) / stage.clientHeight;
      lenisRef.current.scrollTo(y, {
        duration: Math.min(3.2, 1.2 + screens * 0.18),
        easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
      });
    },
    [reduced, timings, total],
  );

  /* Reduced motion: an ordinary page whose sections fade in. */
  useEffect(() => {
    if (!reduced) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('is-visible');
        }),
      { threshold: 0.1 },
    );
    rootRef.current?.querySelectorAll('[data-scene]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reduced]);

  /* Reduced motion: the glass Ns stand still on the home screen. */
  useEffect(() => {
    const host = objectsRef.current;
    const hero = document.getElementById('hero');
    if (!reduced || !host || !hero) return;
    let glass: HeroGlass | null = null;
    let disposed = false;
    const draw = () => {
      const W = host.clientWidth;
      const H = host.clientHeight;
      const base = host.getBoundingClientRect();
      const units = [...hero.querySelectorAll<HTMLElement>('[data-u]')].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          el,
          u: r.left - base.left + r.width / 2 - W / 2,
          v: r.top - base.top + r.height / 2 - H / 2,
          m: [1, 0, 0, 1, 0, 0],
        };
      });
      glass?.measure(W, H, [{ id: 'hero', units }]);
      glass?.paint(0.5, [1]);
      glass?.still();
    };
    Promise.all([glassModule, document.fonts.ready])
      .then(([{ createHeroGlass }]) => (disposed ? null : createHeroGlass(host)))
      .then((made) => {
        if (disposed) return made?.dispose();
        glass = made;
        draw();
      })
      .catch(() => undefined);
    window.addEventListener('resize', draw);
    return () => {
      disposed = true;
      window.removeEventListener('resize', draw);
      glass?.dispose();
    };
  }, [reduced]);

  /* The curved scroll. */
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (reduced || !root || !stage) return;

    const bend = mobile ? MOTION.mobileBend : 1;
    const blurs = !mobile && Math.max(MOTION.enterBlurPx, MOTION.exitBlurPx) > 0;
    let W = 0;
    let H = 0;
    let disposed = false;
    let glass: HeroGlass | null = null;

    const tracks: Track[] = SCENES.map((config) => {
      const el = root.querySelector<HTMLElement>(`[data-scene="${config.id}"]`)!;
      const units = [...el.querySelectorAll<HTMLElement>('[data-u]')].map((unit) => {
        const title = unit.closest('.display') !== null;
        return {
          el: unit,
          u: 0,
          v: 0,
          row: Number(unit.dataset.row ?? 0),
          title,
          rest: title ? REST[config.kind] : 0,
          m: [1, 0, 0, 1, 0, 0],
        };
      });
      return {
        config,
        el,
        units,
        rows: Math.max(0, ...units.map((x) => x.row)),
        words: config.kind === 'about' ? [...el.querySelectorAll<HTMLElement>('[data-word]')] : [],
        size: 0,
        at: 0,
        shown: false,
      };
    });

    /** The scenes with 3D objects, as the glass layer sees them. */
    const staged = tracks.slice(0, STAGE_SCENES.length).map(({ config, units }) => ({ id: config.id, units }));

    /** Read the flat layout, then lay the scenes out along the strip. */
    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      for (const t of tracks) for (const unit of t.units) unit.el.style.transform = '';
      for (const t of tracks) {
        const base = t.el.getBoundingClientRect();
        const block = t.el.querySelector('[data-block]')!.getBoundingClientRect();
        t.size = Math.min(block.height, H);
        for (const unit of t.units) {
          const r = unit.el.getBoundingClientRect();
          unit.u = r.left - base.left + r.width / 2 - W / 2;
          unit.v = r.top - base.top + r.height / 2 - H / 2;
        }
      }
      tracks.forEach((t, i) => {
        if (i === 0) return;
        const prev = tracks[i - 1];
        const gap = t.config.spacing ?? Math.max(0.86, (prev.size + t.size) / 2 / H + 0.3);
        t.at = prev.at + gap * H;
      });
      glass?.measure(W, H, staged);
    };

    /**
     * Strip position for a scroll time. Slow and steady while a scene is read,
     * then one continuous curve to the next, with no change of speed at the
     * joins, so nothing ever jerks.
     */
    const stripAt = (time: number) => {
      const drift = MOTION.holdDrift * H;
      for (let i = 0; i < tracks.length; i++) {
        const a = timings[i];
        const from = tracks[i].at - (i === 0 ? 0 : drift / 2);
        const to = tracks[i].at + (i === 0 ? drift : drift / 2);
        const pace = drift / (a.holdEnd - a.holdStart);
        if (i === LAST) return tracks[i].at;
        if (time <= a.holdEnd) return from + (to - from) * ((time - a.holdStart) / (a.holdEnd - a.holdStart));
        const b = timings[i + 1];
        if (time < b.holdStart) {
          const span = b.holdStart - a.holdEnd;
          const x = (time - a.holdEnd) / span;
          const end = i + 1 === LAST ? tracks[LAST].at : tracks[i + 1].at - drift / 2;
          const endPace = i + 1 === LAST ? 0 : drift / (b.holdEnd - b.holdStart);
          const x2 = x * x;
          const x3 = x2 * x;
          return (
            (2 * x3 - 3 * x2 + 1) * to +
            (x3 - 2 * x2 + x) * pace * span +
            (-2 * x3 + 3 * x2) * end +
            (x3 - x2) * endPace * span
          );
        }
      }
      return tracks[LAST].at;
    };

    const head = { vh: 0 };
    let velocity = 0;
    let lastStrip = 0;
    let dirty = true;
    let group: NavGroup = 'home';
    const opacities: number[] = SCENES.map(() => 0);
    const reaches: number[] = SCENES.map(() => 0);

    const render = (_time: number, deltaMs: number) => {
      const strip = stripAt(head.vh);
      const speed = gsap.utils.clamp(-1, 1, (strip - lastStrip) / H / (Math.max(deltaMs, 8) / 1000) / 2.5);
      lastStrip = strip;
      velocity += (speed - velocity) * (1 - Math.exp(-deltaMs / 160));
      if (Math.abs(velocity) < 0.0015) velocity = 0;
      if (!dirty && speed === 0 && velocity === 0) return;
      dirty = velocity !== 0;

      tracks.forEach((t, i) => {
        const travel = strip - t.at;
        const reach = travel / H;
        const time = timings[i];
        // Contact fades on its heading alone; the form is much taller than the screen edge.
        const half = t.config.kind === 'contact' ? 0.58 : 0.5 + t.size / H / 2;

        // Fade only at the far ends, where the words are nearly off screen.
        const fadeIn = smooth((reach + half * 1.12) / 0.34);
        const fadeOut = 1 - smooth((reach - half * 0.62) / (half * 0.42));
        const opacity = fadeIn * fadeOut;
        const shown = opacity > 0.004;
        opacities[i] = opacity;
        reaches[i] = reach;

        const state = statesRef.current[t.config.id] ?? (statesRef.current[t.config.id] = { progress: 0, phase: 'before', travel: 0 });
        state.travel = reach;
        state.progress = gsap.utils.clamp(0, 1, (head.vh - time.start) / (time.end - time.start));
        state.phase =
          head.vh < time.start ? 'before'
          : head.vh < time.holdStart ? 'enter'
          : i === LAST || head.vh <= time.holdEnd ? 'hold'
          : head.vh < time.end ? 'exit'
          : 'after';

        if (shown !== t.shown) {
          t.shown = shown;
          t.el.style.visibility = shown ? 'visible' : 'hidden';
        }
        if (!shown) return;

        t.el.style.opacity = opacity.toFixed(3);
        t.el.style.setProperty('--progress', state.progress.toFixed(4));

        if (blurs) {
          const inBlur = MOTION.enterBlurPx * (1 - smooth((reach + half * 1.1) / 0.6));
          const outBlur = MOTION.exitBlurPx * smooth((reach - half * 0.55) / (half * 0.6));
          const blur = Math.max(inBlur, outBlur);
          t.el.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : 'none';
        }

        // At rest the contact form is a completely ordinary form.
        if (t.config.kind === 'contact') {
          const settled = Math.abs(travel) < 0.5;
          t.el.style.pointerEvents = Math.abs(reach) < 0.05 ? 'auto' : 'none';
          // Only the heading rides the curve in view; the form appears as it lands.
          t.el.style.setProperty('--form', smooth((0.24 + reach) / 0.22).toFixed(3));
          if (settled) {
            for (const unit of t.units) unit.el.style.transform = '';
            return;
          }
        }

        const warp: WarpInput = {
          travel,
          width: W,
          height: H,
          originX: t.config.originX,
          tilt: t.config.tilt,
          velocity,
          bend,
          rest: REST[t.config.kind],
        };
        const arriving = gsap.utils.clamp(0, 1, -reach);
        const leaving = gsap.utils.clamp(0, 1, reach);
        const spread = MOTION.rowSpread * H;

        for (const unit of t.units) {
          // Upper rows trail on the way in, lower rows lead on the way out.
          const fan = unit.row * leaving * spread - (t.rows - unit.row) * arriving * spread;
          warp.travel = travel + fan;
          warp.rest = unit.rest;
          warp.bend = unit.title ? bend * MOTION.titleBend : bend;
          unit.el.style.transform = warpMatrix(unit.u, unit.v, warp, unit.m);
        }

        // Statement words sharpen one after another as they arrive.
        t.words.forEach((word, n) => {
          const p = 1 - arriving / 0.62;
          const o = smooth(p * 2.2 - (n / t.words.length) * 1.2);
          word.style.opacity = (0.08 + 0.92 * o).toFixed(3);
        });
      });

      const p = head.vh / total;
      dotRef.current!.style.transform = `translate(-50%, ${(p * railRef.current!.clientHeight).toFixed(2)}px)`;
      bgRef.current!.style.transform = `translate3d(${((p - 0.5) * 14).toFixed(3)}%, ${((p - 0.5) * 18).toFixed(3)}%, 0) rotate(${((p - 0.5) * 16).toFixed(3)}deg)`;
      hintRef.current!.style.opacity = (1 - smooth(head.vh / 14)).toFixed(3);

      if (glass) {
        const hero = tracks[0].config;
        // The Ns trail the words at first, then sweep out with them.
        const travel = strip - tracks[0].at;
        glass.follow({
          travel: travel * (0.45 + 0.55 * smooth(travel / H / 0.5)),
          width: W,
          height: H,
          originX: hero.originX,
          tilt: hero.tilt,
          velocity,
          bend,
          rest: REST.hero,
        });
        glass.paint(p, opacities);
      }

      const nearest = tracks.reduce((best, t) => (Math.abs(strip - t.at) < Math.abs(strip - best.at) ? t : best));
      if (nearest.config.nav !== group) {
        group = nearest.config.nav;
        setActive(group);
      }
    };

    const lenis = new Lenis({ autoRaf: false, lerp: MOTION.scrollLerp, smoothWheel: true });
    lenisRef.current = lenis;
    const onScroll = () => {
      ScrollTrigger.update();
      // The header steps aside while words roll in from the top, returns when
      // Contact lands, and stays clear of the form below that.
      const past = lenis.scroll - (total / 100) * H;
      if (past > 24) setTucked(true);
      else if (lenis.scroll < 40 || lenis.direction < 0 || past > -24) setTucked(false);
      else if (lenis.velocity > 0.5) setTucked(true);
    };
    lenis.on('scroll', onScroll);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    measure();
    lastStrip = stripAt(0);

    // One master timeline: scroll drives `head` along the schedule.
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: root.querySelector('.zoom-wrapper'),
        start: 'top top',
        end: 'bottom bottom',
        scrub: MOTION.scrub,
      },
    });
    timeline.to(head, { vh: total, duration: total, ease: 'none' }, 0);
    SCENES.forEach((s, i) => timeline.addLabel(s.id, timings[i].holdStart));
    gsap.ticker.add(render);

    // The glass loads after the page is usable and only draws while on screen.
    const spin = (time: number) => glass?.frame(time, opacities, reaches);
    gsap.ticker.add(spin);
    glassModule
      .then(({ createHeroGlass }) => (disposed ? null : createHeroGlass(objectsRef.current!)))
      .then((made) => {
        if (disposed) return made?.dispose();
        glass = made;
        refresh();
      })
      .catch(() => undefined); // No WebGL: the page simply has no glass.

    const refresh = () => {
      if (disposed) return;
      measure();
      lastStrip = stripAt(head.vh);
      ScrollTrigger.refresh();
      dirty = true;
    };
    let resizeTimer = 0;
    const observer = new ResizeObserver(() => {
      if (stage.clientWidth === W && stage.clientHeight === H) return;
      cancelAnimationFrame(resizeTimer);
      resizeTimer = requestAnimationFrame(refresh);
    });
    observer.observe(stage);
    document.fonts.ready.then(refresh);

    return () => {
      disposed = true;
      cancelAnimationFrame(resizeTimer);
      observer.disconnect();
      gsap.ticker.remove(render);
      gsap.ticker.remove(spin);
      glass?.dispose();
      gsap.ticker.remove(raf);
      timeline.scrollTrigger?.kill();
      timeline.kill();
      lenis.destroy();
      lenisRef.current = null;
      for (const t of tracks) {
        t.el.removeAttribute('style');
        for (const unit of t.units) unit.el.removeAttribute('style');
        for (const word of t.words) word.removeAttribute('style');
      }
    };
    // The schedule is derived from `mobile`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, mobile, statesRef]);

  const contactLead = total - timings[LAST - 1].holdEnd;

  return (
    <div ref={rootRef} className={reduced ? 'site site--reduced' : 'site'}>
      <div ref={bgRef} className="ambient" style={{ background: ambientCss }} aria-hidden="true" />
      <Navbar active={active} tucked={tucked && !reduced} onNavigate={navigate} />

      {!reduced && (
        <>
          <div ref={railRef} className="rail" aria-hidden="true">
            <div ref={dotRef} className="rail-dot" />
          </div>
          <p ref={hintRef} className="hint" aria-hidden="true">
            {SCROLL_HINT}
          </p>
        </>
      )}

      <main>
        <div className="zoom-wrapper" style={reduced ? undefined : { height: `calc(${total} * 1svh + 100svh)` }}>
          <div ref={stageRef} className="zoom-stage">
            {STAGE_SCENES.map((scene) => (
              <Scene key={scene.id} scene={scene} reduced={reduced} />
            ))}
            {/* 3D objects, drawn over the words. Decorative only. */}
            <div ref={objectsRef} className="object-layer" aria-hidden="true" />
          </div>
        </div>

        {/* Pinned over the stage while it arrives, then scrolls on as a normal section. */}
        <div className="contact-track" style={reduced ? undefined : { marginTop: `calc(${-contactLead} * 1svh - 100svh)` }}>
          <ContactSection />
          {!reduced && <div style={{ height: `calc(${contactLead} * 1svh)` }} />}
        </div>
      </main>
    </div>
  );
}
