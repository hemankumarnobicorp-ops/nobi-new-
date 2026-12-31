import {
  BackSide,
  BoxGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
} from 'three';
import { createDotGeometry, createNGeometry } from './geometry';

export interface GlassNOptions {
  /** Front-to-back thickness. The N is 1 unit tall. */
  depth?: number;
  /** Line thickness. 1 is the logo's own. */
  weight?: number;
  /** Size of the rounded edges that catch the light. */
  bevel?: number;
  /** 0 is clear polished glass, 1 is fully frosted. */
  rough?: number;
  /** How far the glass bends what is behind it. */
  thickness?: number;
  /** Strength of the studio light reflections. */
  reflections?: number;
  glass?: string;
}

/**
 * The studio the glass reflects. Clear glass has no look of its own: bright
 * strips next to dark gaps are what make its faces and edges read.
 */
function studio(renderer: WebGLRenderer) {
  const room = new Scene();
  const box = new BoxGeometry(12, 12, 12);
  const walls = new Mesh(box, new MeshBasicMaterial({ color: '#56657f', side: BackSide }));
  room.add(walls);
  const plane = new PlaneGeometry(1, 1);
  // x, y, z, width, height, brightness, colour
  const panels: [number, number, number, number, number, number, string][] = [
    [-4, 2.5, 3, 1.6, 6, 4, '#ffffff'],
    [4.5, 1, 2, 1, 6, 4.5, '#eaf2ff'],
    [0, 5, 1, 7, 2, 3, '#ffffff'],
    [2.2, 2.5, 5, 1.4, 3, 0.7, '#ffe9e2'],
    [-1.6, -4.5, 3, 5, 1.2, 2.5, '#ffd9cf'],
    [-5, 0, -2, 2, 7, 0.02, '#0d1420'],
    [5, -1, -2, 2.4, 7, 0.02, '#0d1420'],
    [-2, 0.5, 5.4, 1.6, 6, 0.05, '#1a2436'],
  ];
  for (const [x, y, z, w, h, power, color] of panels) {
    const panel = new Mesh(
      plane,
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }),
    );
    panel.position.set(x, y, z);
    panel.scale.set(w, h, 1);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0, 0.1, 40);
  pmrem.dispose();
  plane.dispose();
  box.dispose();
  room.children.forEach((o) => ((o as Mesh).material as MeshBasicMaterial).dispose());
  return target;
}

/**
 * The far walls of the glass, seen only through its front. They give the
 * inner edges. three can do this itself, but rebuilds the material every frame
 * and takes many seconds to prepare it on a first visit.
 */
function farWalls(renderer: WebGLRenderer, light: string, dark: string) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    // Blended, yet still in the opaque pass, which is all that glass can see.
    blending: CustomBlending,
    uniforms: {
      light: { value: new Color(light) },
      dark: { value: new Color(dark) },
    },
    vertexShader: `
      varying vec3 n, eye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        n = normalMatrix * normal;
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 n, eye;
      uniform vec3 light, dark;
      void main() {
        vec3 m = normalize(n);
        float rim = 1. - abs(dot(m, normalize(eye)));
        float lit = smoothstep(-.5, .6, dot(m, normalize(vec3(.65, -.6, .3))));
        gl_FragColor = vec4(mix(dark, light, lit), .8 * smoothstep(.2, 1., rim));
      }`,
  });
  const show = () => {
    material.colorWrite = renderer.getRenderTarget() !== null;
  };
  return { material, show };
}

/**
 * The Nobi N and its dot in softly frosted, colourless glass. Glass can only bend
 * what is drawn in the same scene, so anything that should show through it has
 * to be in that scene too.
 */
export function createGlassN(renderer: WebGLRenderer, options: GlassNOptions = {}) {
  const o = {
    depth: 0.19,
    weight: 1.3,
    bevel: 0.017,
    rough: 0.13,
    thickness: 0.34,
    reflections: 1.35,
    glass: '#e6ecf6',
    ...options,
  };

  const light = studio(renderer);
  const glass = new MeshPhysicalMaterial({
    color: o.glass,
    roughness: o.rough,
    transmission: 1,
    ior: 1.62,
    thickness: o.thickness,
    attenuationColor: new Color(o.glass),
    attenuationDistance: 2,
    envMap: light.texture,
    envMapIntensity: o.reflections,
  });
  // A breath of light in the body keeps it readable when it faces straight ahead.
  glass.emissive.set('#e6eeff');
  glass.emissiveIntensity = 0.04;

  const body = new Mesh(createNGeometry(o.depth, o.bevel, o.weight), glass);
  const dot = new Mesh(createDotGeometry(o.depth * 0.5, o.bevel, o.weight * 1.15), glass);

  const inner = farWalls(renderer, '#ffffff', '#3d5590');
  const back = new Mesh(body.geometry, inner.material);
  const backDot = new Mesh(dot.geometry, inner.material);
  back.onBeforeRender = inner.show;
  backDot.onBeforeRender = inner.show;

  const group = new Group();
  group.name = 'nobi-n';
  group.add(back, backDot, body, dot);

  return {
    group,
    /** The material and studio light, for other objects to share. */
    glass,
    env: light.texture,
    /** Another N sharing the same geometry and materials. */
    copy() {
      const twin = group.clone();
      // clone() does not carry callbacks over.
      twin.children[0].onBeforeRender = inner.show;
      twin.children[1].onBeforeRender = inner.show;
      return twin;
    },
    dispose() {
      group.removeFromParent();
      body.geometry.dispose();
      dot.geometry.dispose();
      glass.dispose();
      inner.material.dispose();
      light.dispose();
    },
  };
}
