/** 首页办公室横幅（A 方案）：深色卡片与倾斜透视办公室实景，整块链接直达 /office。 */
export function RetroHeroBanner(props: {
  tag: string;
  heading: string;
  summary: string;
  ctaLabel: string;
  srSuffix: string;
  href: string;
}) {
  return (
    <div className="retro-hero-wrap">
      <a className="retro-hero-card" href={props.href}>
        <span className="retro-hero-tag">
          <span className="retro-hero-dot" aria-hidden="true" />
          {props.tag}
        </span>
        <h2>{props.heading}</h2>
        <span className="retro-hero-sub">{props.summary}</span>
        <span className="retro-hero-go">
          {props.ctaLabel} <span aria-hidden="true">→</span>
        </span>
        <span className="retro-hero-stage" aria-hidden="true">
          <span className="retro-hero-frame">
            <picture>
              <source
                type="image/webp"
                srcSet="/banner/reception-800.webp 800w, /banner/reception-1600.webp 1600w"
                sizes="(max-width: 860px) calc(100vw - 56px), 600px"
              />
              <img
                src="/banner/reception-1600.jpg"
                srcSet="/banner/reception-800.jpg 800w, /banner/reception-1600.jpg 1600w"
                sizes="(max-width: 860px) calc(100vw - 56px), 600px"
                width={1600}
                height={689}
                alt=""
                fetchPriority="high"
                decoding="async"
              />
            </picture>
          </span>
        </span>
        <span className="retro-sr-only">{props.srSuffix}</span>
      </a>
    </div>
  );
}
