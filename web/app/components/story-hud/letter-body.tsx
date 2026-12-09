/**
 * 委托信正文：显示子桓的手写原稿图片（含手写「委托信」标题），原文仍以真实文字保留在
 * 视觉隐藏的段落里，供读屏和爬虫读取。空行分段，段内换行保留，原文由调用方传入，不做改写。
 */
export function LetterBody(props: { body: string; lazy?: boolean }) {
  return (
    <div className="story-letter story-letter--handwritten">
      <picture>
        <source
          type="image/avif"
          srcSet="/letter/handwritten-464.avif 464w, /letter/handwritten-928.avif 928w"
          sizes={LETTER_IMAGE_SIZES}
        />
        <img
          className="story-letter-handwriting"
          src="/letter/handwritten-928.png"
          srcSet="/letter/handwritten-464.png 464w, /letter/handwritten-928.png 928w"
          sizes={LETTER_IMAGE_SIZES}
          alt=""
          width={928}
          height={775}
          loading={props.lazy ? 'lazy' : undefined}
          decoding="async"
        />
      </picture>
      <div className="sr-only">
        {props.body.split('\n\n').map((paragraph) => (
          <p key={paragraph}>
            {paragraph.split('\n').map((line, index) => (
              <span key={line}>
                {index > 0 ? <br /> : null}
                {line}
              </span>
            ))}
          </p>
        ))}
      </div>
    </div>
  );
}

/**
 * 信纸内容宽度：弹窗里最宽 29rem，静态入口里信纸最宽 52rem 减去两侧内边距约 49rem。
 * 两处共用一个 sizes，按较大的静态入口取值，避免 1x 屏把 464w 图放大而发虚。
 */
const LETTER_IMAGE_SIZES = '(max-width: 56rem) calc(100vw - 4.5rem), 49rem';
