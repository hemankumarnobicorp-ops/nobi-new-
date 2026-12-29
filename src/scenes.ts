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

export interface HeroScene extends BaseScene {
  kind: 'hero';
  rows: readonly string[];
  /** Centred lines under the glass N. */
  lines: readonly string[];
}

export interface ServiceScene extends BaseScene {
  kind: 'service';
  /** Title rows on desktop; they wrap by word on small screens. */
  rows: readonly string[];
  copy: string;
  items: readonly string[];
}

export interface AboutScene extends BaseScene {
  kind: 'about';
  statements: readonly string[];
  note: readonly string[];
}

export interface ContactScene extends BaseScene {
  kind: 'contact';
  heading: string;
}

export type SceneConfig = HeroScene | ServiceScene | AboutScene | ContactScene;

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

export const SOCIALS = [
  { label: 'Facebook', href: 'https://www.facebook.com/share/1GQ8B1y2T3/?mibextid=wwXIfr' },
  { label: 'Instagram', href: 'https://www.instagram.com/nobi_corporation' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/nobi-corporation/' },
  { label: 'Email', href: 'mailto:augustine@nobicorporation.com' },
] as const;

export const COPYRIGHT = 'Copyrights 2025 © All rights reserved by Nobi Corporation.';

/* Copy and arrangement follow nobicorporation.com. */
export const SCENES: readonly SceneConfig[] = [
  {
    id: 'hero', kind: 'hero', nav: 'home',
    durationVh: 110, originX: 0, tilt: 1,
    rows: ['ONE STOP', 'DESTINATION FOR', 'YOUR BUSINESS', 'SOLUTIONS'],
    lines: [
      'A team of experts',
      'providing you business solutions',
      'to ensure rapid growth.',
      'We provide 360° total branding solutions',
      'and ensure that there is no part of',
      "your brand's story that's left untold.",
      'Working closely with your sales team',
      'we develop strategies that take',
      'your business closer to the customer.',
    ],
  },
  {
    id: 'business-development', kind: 'service', nav: 'business',
    durationVh: 170, originX: 0, tilt: -0.6,
    rows: ['BUSINESS', 'DEVELOPMENT'],
    copy: 'We offer comprehensive business development, deliver end-to-end growth solutions, ranging from business strategy consulting and market entry support to building distribution networks, forging industry collaborations, and driving projects from conception through execution.',
    items: [
      'Strategic Business Advisory',
      'Opening New Sales Channels',
      'Development of Trade Partners',
      'Project Development & Implementation',
      'Development of Vendor & Resources Management Systems',
    ],
  },
  {
    id: 'branding-solutions', kind: 'service', nav: 'business',
    durationVh: 170, originX: 0, tilt: 0.6,
    rows: ['BRANDING', 'SOLUTIONS'],
    copy: 'We help brands build powerful and consistent brand identities that connect with audiences and create long-term value for the brand.',
    items: [
      'Brand Building',
      'Development of Branding Strategies',
      'Corporate Branding',
      'HealthCare / IT Branding',
      'Promotional Strategies',
      'Advertising & Media Planning Service',
      'Film Production',
    ],
  },
  {
    id: 'digital-marketing', kind: 'service', nav: 'business',
    durationVh: 170, originX: 0, tilt: -0.6,
    rows: ['DIGITAL MARKETING'],
    copy: 'We offer integrated Digital Marketing services designed to help your brand grow, engage, and succeed in the digital space. Our method of strategizing and executing combines creativity, strategy, and data-driven insights to deliver measurable results. From enhancing your online visibility to building meaningful customer connections, we provide end-to-end solutions tailored to your brand’s needs.',
    items: [
      'Social Media Ideation',
      'Social Media Content Development',
      'Website Designing & Development',
      'SEO Implementation',
      'Sales Promotion Strategies & Implementation',
      'Direct Marketing',
    ],
  },
  {
    id: 'event-management', kind: 'service', nav: 'business',
    durationVh: 170, originX: 0, tilt: 0.6,
    rows: ['EVENT', 'MANAGEMENT'],
    copy: 'We specialize in planning and executing events that are thoughtfully designed to meet your goals and leaving ever-lasting impressions in the minds of customers. From planning the concept to completion, our team manages every detail with precision and creativity, ensuring a seamless and memorable experience tailored to your needs.',
    items: [
      'Organizing Dealer Meets, Conferences for Professionals & Off-site Meets',
      'Exhibitions: Design & Interiors',
    ],
  },
  {
    id: 'interior-design', kind: 'service', nav: 'business',
    durationVh: 170, originX: 0, tilt: -0.6,
    rows: ['INTERIOR DESIGN &', 'FABRICATION'],
    copy: 'We have a designated team that focuses on interior design and fabrication solutions, tailored to create functional, aesthetic, and innovative spaces that reflect the brand identity and story, while maintaining practicality and comfort.',
    items: [
      'Factory Design & Implementation',
      'Storage & Warehousing Designing',
      'Office & MD Office / Showroom & Retail Outlet Design & Implementation',
      'Guest House Design & Fabrication',
      'Furniture & Fixtures Design & Implementation',
      'Landscaping Design & Implementation',
    ],
  },
  {
    id: 'about', kind: 'about', nav: 'about',
    durationVh: 150, originX: 0, tilt: 0.6,
    statements: [
      'Nobi Corporation brings to you integrated solutions for your business, ranging from business development, interior designing, exhibitions to branding.',
      'A coming together of dedication, expertise, & passion. We work round the clock to ensure that your brand’s story is communicated perfectly. Our expertise lies in an array of domains from interior designing, website designing, digital marketing & film production.',
    ],
    note: ['We, at Nobi Corporation', 'become your one-stop destination', 'for all your business requirements.'],
  },
  {
    id: 'contact', kind: 'contact', nav: 'contact',
    durationVh: 85, originX: 0, tilt: 0.6, spacing: 0.9,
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
