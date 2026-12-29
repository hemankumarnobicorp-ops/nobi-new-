/**
 * All copy, pacing and motion settings.
 *
 * The motion: every scene sits on one long strip of text that rolls over a
 * curved surface. Words come over the top edge, small and tilted away, flatten
 * out in the middle where they are read, then lean towards the viewer and sweep
 * out past the bottom, while the next scene is already coming over the top.
 *
 *   MOTION      the shape of the curve and how strong it feels
 *   durationVh  how much scroll each scene takes (bigger = slower)
 */

export const MOTION = {
  /* ---- Curve (bend) ---- */
  /** Radius of the curve, in screen heights. Smaller = tighter, more dramatic roll. */
  curveRadius: 0.82,
  /** Zoom strength: how far away words start (top) and how close they get (bottom). */
  depthIn: 1.25,
  depthOut: 1.35,
  /** Lens. Smaller = wider angle = more zoom for the same depth. In screen heights. */
  perspective: 1.25,
  /** How much each row bows into an arc as it travels. 0 = straight rows. */
  rowBend: 0.62,
  /** Multiplies the bow on big titles only. Lists and body text keep rowBend. */
  titleBend: 1.7,
  /** Extra bow while the visitor is actively scrolling; relaxes when they stop. */
  velocityBend: 0.12,
  /** Tilt (degrees) reached one screen height away from centre. */
  roll: 5,
  /** Rows fan apart by this much while travelling and close up as they settle. */
  rowSpread: 0.07,

  /* ---- Speed ---- */
  /** Share of each scene spent arriving / being read / leaving. */
  enter: 0.3,
  hold: 0.4,
  exit: 0.3,
  /** How far text keeps drifting while it is being read, in screen heights. */
  holdDrift: 0.05,
  /** Seconds the animation takes to catch up with the scrollbar. */
  scrub: 1,
  /** Lenis smoothing. Smaller = more glide. */
  scrollLerp: 0.09,

  /* ---- Focus (desktop only) ----
     Off on purpose. Animated CSS blur freezes the first scroll for up to a
     second on ordinary graphics chips. 12 and 8 give the soft look if wanted. */
  enterBlurPx: 0,
  exitBlurPx: 0,

  /* ---- Mobile (below this width): no blur, shorter scroll, and more bow because a
     narrow screen flattens the arc ----  */
  mobileBreakpoint: 768,
  mobileDuration: 0.7,
  mobileBend: 1.9,
} as const satisfies Record<string, number>;

export type NavGroup = 'home' | 'business' | 'about' | 'contact';

interface BaseScene {
  id: string;
  nav: NavGroup;
  /** Scroll length on desktop, in vh. */
  durationVh: number;
  /** Zoom origin: where on screen the words grow from. 0 = centre, -1 / 1 = left / right edge. */
  originX: number;
  /** Tilt direction and strength, multiplies MOTION.roll. */
  tilt: number;
  /** Share of the scene held still for reading. Defaults to MOTION.hold. */
  hold?: number;
  /** Distance to the previous scene, in screen heights. */
  spacing?: number;
}

export interface TitleScene extends BaseScene {
  kind: 'title';
  /** Each entry is one row on desktop; rows wrap by word on small screens. */
  rows: readonly string[];
  /** Horizontal position of each row. */
  align: readonly ('left' | 'right' | 'spread' | 'center')[];
  level: 'h1' | 'h2' | 'p';
  /** Heading for screen readers when the visible text is not itself a heading. */
  srHeading?: string;
}

export interface TextScene extends BaseScene {
  kind: 'text';
  copy: string;
  srHeading?: string;
  align: 'left' | 'right';
}

export interface DetailScene extends BaseScene {
  kind: 'detail';
  /** id of the title scene that names this list. */
  titleId: string;
  lead: string;
  items: readonly string[];
}

export interface ContactScene extends BaseScene {
  kind: 'contact';
  heading: string;
}

export type SceneConfig = TitleScene | TextScene | DetailScene | ContactScene;

export const SCROLL_HINT = 'Scroll';

export const SERVICES = [
  { id: 'business-development', label: 'Business Development' },
  { id: 'branding-solutions', label: 'Branding Solutions' },
  { id: 'digital-marketing', label: 'Digital Marketing' },
  { id: 'event-management', label: 'Event Management' },
  { id: 'interior-design', label: 'Interior Design & Fabrication' },
] as const;

/** The form cannot send yet. Set to true once its endpoint is connected. */
export const SHOW_CONTACT_FORM: boolean = false;

export const OFFICES = [
  {
    label: 'India',
    address: 'No.10 Haddows Road, Thousand Lights West, Nungambakkam, Chennai - 600006',
    phones: ['+91 98407 03111'],
  },
  {
    label: 'USA',
    address: '2652 Carrickton Circle, Orlando, Florida - 32824',
    phones: ['+1 (937) 803-3828', '+1 (848) 219-3756'],
  },
] as const;

export const SCENES: readonly SceneConfig[] = [
  {
    id: 'hero', kind: 'title', nav: 'home', level: 'h1',
    durationVh: 100, originX: 0, tilt: 1,
    rows: ['ONE STOP DESTINATION', 'FOR YOUR BUSINESS', 'SOLUTIONS'],
    align: ['spread', 'spread', 'left'],
  },
  {
    id: 'intro', kind: 'text', nav: 'home',
    durationVh: 150, originX: -0.15, tilt: -0.6, align: 'left',
    srHeading: 'What we do',
    copy: "We provide 360° total branding solutions and ensure that no part of your brand's story is left untold.",
  },

  {
    id: 'business-development', kind: 'title', nav: 'business', level: 'h2',
    durationVh: 100, originX: 0.2, tilt: 1,
    rows: ['BUSINESS', 'DEVELOPMENT'], align: ['left', 'right'],
  },
  {
    id: 'business-development-list', kind: 'detail', nav: 'business', titleId: 'business-development',
    durationVh: 150, originX: 0, tilt: -0.5,
    lead: 'End-to-end growth, from strategy and market entry to execution.',
    items: [
      'Strategic Business Advisory',
      'Opening New Sales Channels',
      'Development of Trade Partners',
      'Project Development & Implementation',
      'Vendor & Resource Management Systems',
    ],
  },

  {
    id: 'branding-solutions', kind: 'title', nav: 'business', level: 'h2',
    durationVh: 100, originX: -0.2, tilt: -1,
    rows: ['BRANDING', 'SOLUTIONS'], align: ['right', 'left'],
  },
  {
    id: 'branding-solutions-list', kind: 'detail', nav: 'business', titleId: 'branding-solutions',
    durationVh: 150, originX: 0, tilt: 0.5,
    lead: 'Powerful, consistent brand identities that connect with audiences.',
    items: [
      'Brand Building',
      'Branding Strategies',
      'Corporate Branding',
      'Healthcare / IT Branding',
      'Promotional Strategies',
      'Advertising & Media Planning',
      'Film Production',
    ],
  },

  {
    id: 'digital-marketing', kind: 'title', nav: 'business', level: 'h2',
    durationVh: 100, originX: 0, tilt: 1,
    rows: ['DIGITAL', 'MARKETING'], align: ['left', 'right'],
  },
  {
    id: 'digital-marketing-list', kind: 'detail', nav: 'business', titleId: 'digital-marketing',
    durationVh: 150, originX: 0, tilt: -0.5,
    lead: 'Creativity, strategy and data working together for measurable results.',
    items: [
      'Social Media Ideation',
      'Social Media Content Development',
      'Website Design & Development',
      'SEO Implementation',
      'Sales Promotion Strategies',
      'Direct Marketing',
    ],
  },

  {
    id: 'event-management', kind: 'title', nav: 'business', level: 'h2',
    durationVh: 100, originX: 0.2, tilt: -1,
    rows: ['EVENT', 'MANAGEMENT'], align: ['right', 'left'],
  },
  {
    id: 'event-management-list', kind: 'detail', nav: 'business', titleId: 'event-management',
    durationVh: 150, originX: 0, tilt: 0.5,
    lead: 'Every detail managed, from concept to completion.',
    items: ['Dealer Meets, Conferences & Off-site Meets', 'Exhibitions: Design & Interiors'],
  },

  {
    id: 'interior-design', kind: 'title', nav: 'business', level: 'h2',
    durationVh: 100, originX: -0.2, tilt: 1,
    rows: ['INTERIOR DESIGN', '& FABRICATION'], align: ['left', 'right'],
  },
  {
    id: 'interior-design-list', kind: 'detail', nav: 'business', titleId: 'interior-design',
    durationVh: 150, originX: 0, tilt: -0.5,
    lead: "Functional, inventive spaces that reflect your brand's story.",
    items: [
      'Factory Design & Implementation',
      'Storage & Warehouse Design',
      'Office, Showroom & Retail Design',
      'Guest House Design & Fabrication',
      'Furniture & Fixtures',
      'Landscaping',
    ],
  },

  {
    id: 'about', kind: 'title', nav: 'about', level: 'p', srHeading: 'About Nobi Corporation',
    durationVh: 65, originX: 0, tilt: 1, hold: 0.25,
    rows: ['DEDICATION.'], align: ['left'],
  },
  {
    id: 'about-expertise', kind: 'title', nav: 'about', level: 'p',
    durationVh: 55, originX: 0.2, tilt: -1, hold: 0.2, spacing: 0.7,
    rows: ['EXPERTISE.'], align: ['right'],
  },
  {
    id: 'about-passion', kind: 'title', nav: 'about', level: 'p',
    durationVh: 55, originX: -0.2, tilt: 1, hold: 0.2, spacing: 0.7,
    rows: ['PASSION.'], align: ['left'],
  },
  {
    id: 'about-statement', kind: 'text', nav: 'about', align: 'right',
    durationVh: 100, originX: 0.1, tilt: -0.6,
    copy: "We work round the clock to ensure your brand's story is communicated perfectly.",
  },

  {
    id: 'contact', kind: 'contact', nav: 'contact',
    durationVh: 85, originX: 0, tilt: 0.6, spacing: 0.66,
    heading: 'Request Our Service',
  },
];

/* ------------------------------------------------------------------ */

export interface SceneTiming {
  start: number;
  holdStart: number;
  holdEnd: number;
  end: number;
}

/** Where each scene's stages fall along the scroll, in vh. */
export function buildSchedule(mobile: boolean) {
  const k = mobile ? MOTION.mobileDuration : 1;
  let at = 0;
  const timings: SceneTiming[] = SCENES.map((scene, i) => {
    const len = scene.durationVh * k;
    const hold = scene.hold ?? MOTION.hold;
    const side = (1 - hold) / (MOTION.enter + MOTION.exit);
    const start = at;
    at += len;
    const first = i === 0;
    const last = i === SCENES.length - 1;
    return {
      start,
      holdStart: first ? 0 : last ? at : start + len * MOTION.enter * side,
      holdEnd: last ? at : at - len * MOTION.exit * side,
      end: at,
    };
  });
  return { timings, total: at };
}

/** Live state of each scene, refreshed every frame. Phase 2 objects read this. */
export interface SceneState {
  /** 0 as the scene starts arriving, 1 when it has fully left. */
  progress: number;
  phase: 'before' | 'enter' | 'hold' | 'exit' | 'after';
  /** Distance from reading position in screen heights: negative above, positive below. */
  travel: number;
}
export type SceneStates = Record<string, SceneState>;
