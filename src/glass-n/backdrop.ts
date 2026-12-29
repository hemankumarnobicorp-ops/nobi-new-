import {
  AddEquation,
  CanvasTexture,
  Color,
  CustomBlending,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector2,
  type WebGLRenderer,
} from 'three';
import { AMBIENT } from '../ambient';

/** A colour as GLSL, left in sRGB because CSS blends gradients that way. */
const rgb = (hex: string) => `vec3(${new Color(hex).convertLinearToSRGB().toArray().map((n) => n.toFixed(5))})`;
const num = (n: number) => n.toFixed(4);

export interface Letter {
  el: HTMLElement;
  /** Centre in the flat layout, px from the screen centre, y down. */
  u: number;
  v: number;
  /** Current CSS matrix of the letter. */
  m: number[];
}

/**
 * A copy of the page (its gradient and its letters) that only the glass can
 * see. Letters are drawn into a texture once; scrolling just moves them, so it
 * costs next to nothing per frame.
 */
export function createBackdrop(renderer: WebGLRenderer) {
  const group = new Group();
  const plane = new PlaneGeometry(2, 2);

  // The same gradient and drift as the page background.
  const sky = new ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      size: { value: new Vector2(1, 1) },
      p: { value: 0 },
    },
    vertexShader: `
      varying vec2 at;
      void main() { at = position.xy * vec2(.5, -.5); gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      varying vec2 at;
      uniform vec2 size;
      uniform float p;
      void main() {
        vec2 box = size * 1.9;
        vec2 q = at * size - (p - .5) * vec2(.14, .18) * box;
        float a = radians((p - .5) * 16.), c = cos(a), s = sin(a);
        q = vec2(c * q.x + s * q.y, c * q.y - s * q.x) / box + .5;
        vec3 col = ${rgb(AMBIENT.base)};
        ${AMBIENT.pools
          .map((o) => `col = mix(${rgb(o.color)}, col, smoothstep(0., 1., length((q - vec2(${num(o.x)}, ${num(o.y)})) / vec2(${num(o.rx)}, ${num(o.ry)}))));`)
          .join('\n')}
        gl_FragColor = vec4(pow((col + .055) / 1.055, vec3(2.4)), 1.);
      }`,
  });

  const glyphs = new ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    // Blended, yet still in the opaque pass, which is all that glass can see.
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
    uniforms: { size: { value: new Vector2(1, 1) }, atlas: { value: null } },
    vertexShader: `
      attribute vec4 turn, cell;
      attribute vec2 at, box;
      attribute vec3 tint;
      attribute float fade;
      uniform vec2 size;
      varying vec2 where;
      varying vec4 ink;
      void main() {
        vec2 q = position.xy * vec2(.5, -.5) * box;
        vec2 px = at + turn.xy * q.x + turn.zw * q.y;
        where = cell.xy + (position.xy * vec2(.5, -.5) + .5) * cell.zw;
        ink = vec4(tint, fade);
        gl_Position = vec4(px / size * vec2(2., -2.), 0., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 where;
      varying vec4 ink;
      void main() { gl_FragColor = vec4(ink.rgb, ink.a * texture2D(atlas, where).r); }`,
  });

  const letterMesh = new Mesh(new InstancedBufferGeometry(), glyphs);
  const meshes = [new Mesh(plane, sky), letterMesh];
  meshes.forEach((mesh, i) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = i - 2;
    // Glass renders what is behind it to a target; the page itself stays clear.
    mesh.onBeforeRender = () => {
      (mesh.material as ShaderMaterial).colorWrite = renderer.getRenderTarget() !== null;
    };
    group.add(mesh);
  });

  let sources: { letters: Letter[]; words: (HTMLElement | null)[] }[] = [];
  let turn = new InstancedBufferAttribute(new Float32Array(0), 4);
  let at = new InstancedBufferAttribute(new Float32Array(0), 2);
  let fade = new InstancedBufferAttribute(new Float32Array(0), 1);

  /** Draw every distinct letter once. */
  function measure(W: number, H: number, groups: { units: Letter[] }[]) {
    sky.uniforms.size.value.set(W, H);
    glyphs.uniforms.size.value.set(W, H);
    sources = groups.map(({ units }) => ({
      letters: units,
      words: units.map((l) => l.el.closest<HTMLElement>('[data-word]')),
    }));
    const letters = sources.flatMap((s) => s.letters);

    const paper = document.createElement('canvas');
    const ink = paper.getContext('2d')!;
    const width = 1024;
    const pad = 3;
    const cells = new Map<string, { x: number; y: number; w: number; h: number; font: string; text: string; drop: number }>();
    let x = 0;
    let y = 0;
    let shelf = 0;
    const placed = letters.map(({ el }) => {
      const style = getComputedStyle(el);
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = el.textContent ?? '';
      const w = el.offsetWidth;
      const key = `${font}|${text}|${w}`;
      let cell = cells.get(key);
      if (!cell) {
        ink.font = font;
        const box = ink.measureText('H');
        const cw = Math.ceil(w) + pad * 2;
        const ch = Math.ceil(box.fontBoundingBoxAscent + box.fontBoundingBoxDescent) + pad * 2;
        if (x + cw > width) {
          x = 0;
          y += shelf;
          shelf = 0;
        }
        const drop = (box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2;
        cell = { x, y, w: cw, h: ch, font, text, drop };
        cells.set(key, cell);
        x += cw;
        shelf = Math.max(shelf, ch);
      }
      return { cell, color: new Color(style.color) };
    });

    paper.width = width;
    paper.height = Math.max(1, y + shelf);
    ink.fillStyle = '#000';
    ink.fillRect(0, 0, paper.width, paper.height);
    ink.fillStyle = '#fff';
    for (const c of cells.values()) {
      ink.font = c.font;
      ink.fillText(c.text, c.x + pad, c.y + c.h / 2 + c.drop);
    }
    glyphs.uniforms.atlas.value?.dispose();
    const atlas = new CanvasTexture(paper);
    atlas.flipY = false;
    atlas.generateMipmaps = false;
    atlas.minFilter = LinearFilter;
    glyphs.uniforms.atlas.value = atlas;

    const n = letters.length;
    const geometry = new InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.instanceCount = n;
    const fixed = (size: number, read: (i: number) => number[]) =>
      new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => read(i)).flat()), size);
    geometry.setAttribute('box', fixed(2, (i) => [placed[i].cell.w, placed[i].cell.h]));
    geometry.setAttribute('cell', fixed(4, (i) => {
      const c = placed[i].cell;
      return [c.x / paper.width, c.y / paper.height, c.w / paper.width, c.h / paper.height];
    }));
    geometry.setAttribute('tint', fixed(3, (i) => placed[i].color.toArray()));
    turn = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    at = new InstancedBufferAttribute(new Float32Array(n * 2), 2);
    fade = new InstancedBufferAttribute(new Float32Array(n), 1);
    geometry.setAttribute('turn', turn);
    geometry.setAttribute('at', at);
    geometry.setAttribute('fade', fade);
    letterMesh.geometry.dispose();
    letterMesh.geometry = geometry;
  }

  /** Follow the page. `p` is scroll progress, 0 to 1; one opacity per source. */
  function update(p: number, opacities: number[]) {
    sky.uniforms.p.value = p;
    let i = 0;
    sources.forEach(({ letters, words }, s) => {
      const shown = opacities[s] > 0.004;
      letters.forEach((l, j) => {
        const [a, b, c, d, e, f] = l.m;
        turn.setXYZW(i, a, b, c, d);
        at.setXY(i, l.u + e, l.v + f);
        fade.setX(i, shown ? opacities[s] * Number(words[j]?.style.opacity || 1) : 0);
        i++;
      });
    });
    turn.needsUpdate = at.needsUpdate = fade.needsUpdate = true;
  }

  return {
    group,
    measure,
    update,
    dispose() {
      plane.dispose();
      letterMesh.geometry.dispose();
      glyphs.uniforms.atlas.value?.dispose();
      sky.dispose();
      glyphs.dispose();
    },
  };
}
