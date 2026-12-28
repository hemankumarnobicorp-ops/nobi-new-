import type { SceneConfig, TitleScene } from '../scenes';

type StageScene = Exclude<SceneConfig, { kind: 'contact' }>;

/** One display row. Every letter is its own [data-u] so it can ride the curve. */
export function LetterRow({ text, row, align = 'left' }: { text: string; row: number; align?: string }) {
  return (
    <span className={`row row--${align}`} aria-hidden="true">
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

/** Running text, split into letters so long lines bend as one smooth arc. */
function Prose({ text, row = 0 }: { text: string; row?: number }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <span key={i}>
            {i > 0 && ' '}
            <span className="word word--prose" data-word>
              {[...word].map((letter, j) => (
                <span className="u" data-u data-row={row} key={j}>
                  {letter}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

function Title({ scene }: { scene: TitleScene }) {
  const Tag = scene.level;
  return (
    <>
      {scene.srHeading && <h2 className="sr-only">{scene.srHeading}</h2>}
      <Tag className={`display display--${scene.id}`} id={`${scene.id}-title`}>
        <span className="sr-only">{scene.rows.join(' ')}</span>
        {scene.rows.map((text, i) => (
          <LetterRow key={text} text={text} row={i} align={scene.align[i]} />
        ))}
      </Tag>
    </>
  );
}

export function Scene({ scene }: { scene: StageScene }) {
  return (
    <section
      id={scene.id}
      data-scene={scene.id}
      className={`scene scene--${scene.kind}`}
      aria-labelledby={scene.kind === 'detail' ? `${scene.titleId}-title` : undefined}
    >
      <div className="scene-block" data-block>
        {scene.kind === 'title' && <Title scene={scene} />}

        {scene.kind === 'text' && (
          <>
            {scene.srHeading && <h2 className="sr-only">{scene.srHeading}</h2>}
            <p className={`statement statement--${scene.align}`}>
              <Prose text={scene.copy} />
            </p>
          </>
        )}

        {scene.kind === 'detail' && (
          <div className="detail">
            <p className="lead">
              <Prose text={scene.lead} />
            </p>
            <ul className="list">
              {scene.items.map((item, i) => (
                <li key={item}>
                  <Prose text={item} row={i} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
