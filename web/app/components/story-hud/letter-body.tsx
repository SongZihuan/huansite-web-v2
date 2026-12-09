/**
 * 委托信正文：显示子桓的手写原稿图片（含手写「委托信」标题），原文仍以真实文字保留在
 * 视觉隐藏的段落里，供读屏和爬虫读取。空行分段，段内换行保留，原文由调用方传入，不做改写。
 */
export function LetterBody(props: { body: string }) {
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

/** 信纸内容宽度：桌面弹窗最宽 32rem 减去两侧内边距，窄屏随视口收缩。 */
const LETTER_IMAGE_SIZES = '(max-width: 36rem) calc(100vw - 4.5rem), 29rem';
