/**
 * 首页办公室横幅：深色卡片与倾斜透视办公室实景，整块是一个链接，直达 /office。
 * 标题处显示子桓的手写原稿图片（黑字转暖白、蓝字保持蓝色、透明底），原文仍以真实文字
 * 放在视觉隐藏的 span 里（不是标题），供读屏和爬虫读取，同时作为链接的可访问名称。
 */
export function RetroHeroBanner(props: {
  label: string;
  srSuffix: string;
  href: string;
}) {
  return (
    <div className="retro-hero-wrap">
      <a className="retro-hero-card" href={props.href}>
        <span className="retro-sr-only">{props.label}</span>
        <picture>
          <source
            type="image/avif"
            srcSet="/banner/home-handwriting-640.avif 640w, /banner/home-handwriting-1280.avif 1280w"
            sizes={HANDWRITING_SIZES}
          />
          <img
            className="retro-hero-handwriting"
            src="/banner/home-handwriting-1280.png"
            srcSet="/banner/home-handwriting-640.png 640w, /banner/home-handwriting-1280.png 1280w"
            sizes={HANDWRITING_SIZES}
            alt=""
            width={1280}
            height={594}
            decoding="async"
          />
        </picture>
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

/**
 * 手写图的显示宽度：桌面三栏时中间卡片内容宽约 580px；≤860px 单栏，窄屏内外边距逐级收窄。
 */
const HANDWRITING_SIZES =
  '(max-width: 560px) calc(100vw - 56px), (max-width: 760px) calc(100vw - 64px), (max-width: 860px) calc(100vw - 88px), 580px';
