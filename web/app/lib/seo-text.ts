/**
 * 依赖输入：待裁剪的标题或描述字符串。
 * 目标输出：按站点 SEO 显示宽度上限裁好的英文文章 title 与 meta description。
 * 任务边界：纯函数。中文页继续用原文；只在英文文章 SEO 字段超出上限时裁剪。
 */

const WIDE_CHAR =
  /[ᄀ-ᅟ⺀-〾぀-㏿㐀-䶿一-鿿ꥠ-꥿가-힣豈-﫿︰-﹏！-｠￠-￦\u{20000}-\u{3fffd}]/u;

const ELLIPSIS = '…';

/** 与 seo-rules 相同：汉字和全角标点算 2，其余算 1。 */
export function seoDisplayWidth(text: string): number {
  let width = 0;
  for (const char of text) width += WIDE_CHAR.test(char) ? 2 : 1;
  return width;
}

/** 超出上限时按词边界截断并加上省略号，结果含省略号仍不超过上限。 */
export function clipDisplayWidth(text: string, max: number): string {
  if (seoDisplayWidth(text) <= max) return text;
  const budget = Math.max(0, max - seoDisplayWidth(ELLIPSIS));
  let out = '';
  for (const char of text) {
    if (seoDisplayWidth(out + char) > budget) break;
    out += char;
  }
  const clipped = out.replace(/\s+\S*$/u, '').trim() || out.trim();
  return `${clipped}${ELLIPSIS}`;
}

/** 英文文章 title：完整「标题 - 站名」超宽时先去掉站名，仍超宽再按词边界截断加省略号。 */
export function fitEnglishArticleTitle(
  seoTitle: string,
  siteName: string,
  max = 60,
): string {
  const full = `${seoTitle} - ${siteName}`;
  if (seoDisplayWidth(full) <= max) return full;
  if (seoDisplayWidth(seoTitle) <= max) return seoTitle;
  return clipDisplayWidth(seoTitle, max);
}
