import { Suspense, lazy, type ComponentType } from 'react';
import type { AboutScene, HeroScene, SceneConfig, ServiceScene } from '../scenes';

/** If the cube cannot be downloaded, the page simply goes without it. */
const MetalRubics = lazy<ComponentType<Record<string, unknown>>>(() =>
  import('./originkit/ui/metal-rubics').catch(() => ({ default: () => null })),
);

type StageScene = Exclude<SceneConfig, { kind: 'contact' }>;

/** One display row. Every letter is its own [data-u] so it can ride the curve. */
export function LetterRow({ text, row }: { text: string; row: number }) {
  return (
    <span className="row" aria-hidden="true">
      {text.split(' ').map((word, i) => (
        <span className="word" key={i}>
          {[...word].map((letter, j) => (
            <span className="u" data-u data-row={row} key={j}>
              {letter}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/** Small running text. Each word rides the curve as one piece. */
function Prose({ text, row = 0, fade = false }: { text: string; row?: number; fade?: boolean }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <span key={i}>
            {i > 0 && ' '}
            <span className="u" data-u data-row={row} data-word={fade ? '' : undefined}>
              {word}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

function Title({ scene }: { scene: HeroScene | ServiceScene }) {
  const Tag = scene.kind === 'hero' ? 'h1' : 'h2';
  return (
    <Tag className={`display display--${scene.kind}`} id={`${scene.id}-title`}>
      <span className="sr-only">{scene.rows.join(' ')}</span>
      {scene.rows.map((text, i) => (
        <LetterRow key={text} text={text} row={i} />
      ))}
    </Tag>
  );
}

/** Title on the left; the glass N with centred lines under it on the right. */
function Hero({ scene }: { scene: HeroScene }) {
  return (
    <div className="hero">
      <Title scene={scene} />
      <div className="hero-side">
        {/* Holds the place of the glass N, which is drawn on the canvas above. */}
        <span className="hero-mark" data-u data-mark data-row={0} aria-hidden="true" />
        <p className="hero-lines">
          {scene.lines.map((line, i) => (
            <span className="line" key={line}>
              <Prose text={line} row={1 + i * 0.25} />{' '}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

/** Centred title and paragraph, then the list just right of the middle. */
function Service({ scene, reduced }: { scene: ServiceScene; reduced: boolean }) {
  return (
    <div className="service">
      <Title scene={scene} />
      <p className="service-copy">
        <Prose text={scene.copy} row={1.5} />
      </p>
      <div className="service-body">
        {/* Holds the place of the 3D object, which is drawn on the canvas above. */}
        <span className="service-mark" data-u data-mark data-row={2} aria-hidden="true">
          {/* This one is a component of its own and rides the curve with its placeholder. */}
          {scene.id === 'business-development' && !reduced && (
            <span className="service-cube">
              <Suspense fallback={null}>
                <MetalRubics style={{ minWidth: 0, minHeight: 0 }} />
              </Suspense>
            </span>
          )}
        </span>
        <ul className="service-list">
          {scene.items.map((item, i) => (
            <li key={item}>
              <Prose text={item} row={2 + i * 0.3} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Two statements on the left, a short note on the right. */
function About({ scene }: { scene: AboutScene }) {
  return (
    <div className="about">
      <h2 className="sr-only">About Nobi Corporation</h2>
      <div className="about-statements">
        {scene.statements.map((text, i) => (
          <p key={text}>
            <Prose text={text} row={i} fade />
          </p>
        ))}
      </div>
      <p className="about-note">
        {scene.note.map((line, i) => (
          <span className="line" key={line}>
            <Prose text={line} row={1 + i * 0.25} />{' '}
          </span>
        ))}
      </p>
    </div>
  );
}

export function Scene({ scene, reduced }: { scene: StageScene; reduced: boolean }) {
  return (
    <section
      id={scene.id}
      data-scene={scene.id}
      className={`scene scene--${scene.kind}`}
      aria-labelledby={scene.kind === 'about' ? undefined : `${scene.id}-title`}
    >
      <div className="scene-block" data-block>
        {scene.kind === 'hero' && <Hero scene={scene} />}
        {scene.kind === 'service' && <Service scene={scene} reduced={reduced} />}
        {scene.kind === 'about' && <About scene={scene} />}
      </div>
    </section>
  );
}
