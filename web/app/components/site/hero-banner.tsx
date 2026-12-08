import { text } from './text.ts';

/** 首页 3D 办公室横幅：现代高对比视觉与周围复古版式形成反差，直达 /office。 */
export function RetroHeroBanner(props: {
  heading: string;
  summary: string;
  ctaLabel: string;
  ctaHref: string;
  note: string;
}) {
  return (
    <section className="retro-hero" aria-labelledby="hero-h">
      <div className="retro-scene" aria-hidden="true">
        <div className="retro-cube retro-c1">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="retro-cube retro-c2">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="retro-cube retro-c3">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <span className="retro-eyebrow">{text.heroEyebrow}</span>
      <h2 id="hero-h">{props.heading}</h2>
      <p>{props.summary}</p>
      <a className="retro-cta" href={props.ctaHref}>
        {props.ctaLabel} <span aria-hidden="true">→</span>
      </a>
      <p className="retro-note">{props.note}</p>
    </section>
  );
}
