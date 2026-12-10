/**
 * 依赖输入：config.json、posts.ts、pages.ts（OG 图片路径）。
 * 目标输出：全站 1200×630 OG 分享图清单、标题字号与行数估算，以及渲染用 HTML 模板。
 *   默认卡（首页、栏目页、办公室、隐私页共用）：左侧头像 Logo，右侧品牌名与一句定位。
 *   文章卡：只放大标题，底部一行「小桓 - 日期」。整张图只出现一次站点域名，没有摘要、角标和多层边框。
 * 任务边界：只导出纯函数，不启动浏览器、不读写文件系统。
 */

import { DEFAULT_OG_IMAGE, postOgImagePath } from '../../app/lib/pages.ts';
import { postSeoTitle, sortedPosts } from '../../app/lib/posts.ts';
import config from '../../config.json' with { type: 'json' };

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** 缩到 400px 宽（三分之一）时仍不小于 18px。 */
export const OG_MIN_FONT_PX = 56;
/** 标题最多行数。 */
export const OG_MAX_TITLE_LINES = 3;
/** 文章卡标题可选字号，从大到小试，取第一个不超过最多行数的。 */
export const OG_TITLE_FONT_STEPS = [88, 80, 72, 64, 56] as const;

const PAD_X = 80;
/** 文章卡标题可用宽度。 */
export const OG_TITLE_MAX_WIDTH = OG_WIDTH - PAD_X * 2;

/** 默认卡的一句定位，按短语分行，避免在词中间断开。 */
export const OG_DEFAULT_TAGLINE = ['独立开发者小桓的', '开源项目与技术博客'];

export type OgDefaultCard = {
  readonly kind: 'default';
  /** 相对于 web/public 的输出路径，例如 og/default.png。 */
  readonly filePath: string;
  readonly brand: string;
  readonly tagline: readonly string[];
};

export type OgArticleCard = {
  readonly kind: 'article';
  readonly filePath: string;
  readonly title: string;
  /** 底部署名行，例如「小桓 - 2026-11-25」。 */
  readonly byline: string;
};

export type OgCardSpec = OgDefaultCard | OgArticleCard;

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** 文章卡底部署名：「小桓 - 日期」，没有日期时只有名字。 */
export function ogByline(person: string, date: string | undefined): string {
  return date ? `${person} - ${date}` : person;
}

export function ogCardSpecs(): OgCardSpec[] {
  const { name, person } = config.site;
  return [
    {
      kind: 'default',
      filePath: DEFAULT_OG_IMAGE.replace(/^\//, ''),
      brand: name,
      tagline: OG_DEFAULT_TAGLINE,
    },
    ...sortedPosts.map(
      (post): OgArticleCard => ({
        kind: 'article',
        filePath: postOgImagePath(post).replace(/^\//, ''),
        title: postSeoTitle(post),
        byline: ogByline(person, post.publishedAt),
      }),
    ),
  ];
}

/** 卡片上所有可见文字（不含域名），供检查分隔符与内容。 */
export function ogCardTexts(spec: OgCardSpec): string[] {
  return spec.kind === 'default'
    ? [spec.brand, ...spec.tagline]
    : [spec.title, spec.byline];
}

/** 字符的估算宽度（以 em 计）：汉字与全角标点 1，ASCII 字母数字约 0.62，空格 0.3。 */
function charWidthEm(char: string): number {
  if (char === ' ') return 0.3;
  const code = char.codePointAt(0) ?? 0;
  if (code < 0x80) return 0.62;
  return 1;
}

/** 按「汉字逐字、拉丁词整词」的断行规则估算行数，宽度估算偏保守。 */
export function estimateLineCount(
  text: string,
  fontSize: number,
  maxWidth: number,
): number {
  // 拉丁词整段、空白、其他字符（汉字与全角标点）逐个。
  const tokens = text.match(/[!-~]+|\s|[^\p{ASCII}]/gu) ?? [];
  let lines = 1;
  let current = 0;
  for (const token of tokens) {
    const width = tokenWidthEm(token) * fontSize;
    const isSpace = token.trim() === '';
    if (!isSpace && current > 0 && current + width > maxWidth) {
      lines += 1;
      current = width;
    } else if (!isSpace || current > 0) {
      current += width;
    }
  }
  return lines;
}

function tokenWidthEm(token: string): number {
  return [...token].reduce((sum, char) => sum + charWidthEm(char), 0);
}

/** 把标题切成词（中文按词典分词），只在词与词之间换行，避免把「模式」这样的词拆到两行。 */
export function ogTitleSegments(title: string): string[] {
  const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
  return [...segmenter.segment(title)].map((part) => part.segment);
}

/** 文章卡标题的字号与估算行数：从大到小取第一个不超过最多行数的字号，最小 56px。 */
export function ogTitleLayout(
  title: string,
  maxWidth: number = OG_TITLE_MAX_WIDTH,
): { readonly fontSize: number; readonly lines: number } {
  for (const fontSize of OG_TITLE_FONT_STEPS) {
    const lines = estimateLineCount(title, fontSize, maxWidth);
    if (lines <= OG_MAX_TITLE_LINES) return { fontSize, lines };
  }
  const fontSize = OG_MIN_FONT_PX;
  return { fontSize, lines: estimateLineCount(title, fontSize, maxWidth) };
}

const BASE_STYLE = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${OG_WIDTH}px;
      height: ${OG_HEIGHT}px;
      overflow: hidden;
      background: #002f6c;
      color: #ffffff;
      font-family: "PingFang SC", "Hiragino Sans GB", "Heiti SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif;
    }
    .card {
      width: ${OG_WIDTH}px;
      height: ${OG_HEIGHT}px;
      padding: 64px ${PAD_X}px 56px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .host {
      font-size: ${OG_MIN_FONT_PX}px;
      line-height: 1.2;
      font-weight: 700;
      color: #ffd08a;
      white-space: nowrap;
    }`;

function renderDefaultCard(
  spec: OgDefaultCard,
  host: string,
  logoSrc: string | undefined,
): string {
  const brand = escapeHtml(spec.brand);
  const tagline = spec.tagline
    .map((part) => `<span class="phrase">${escapeHtml(part)}</span>`)
    .join('');
  const logo = logoSrc
    ? `<img class="logo" src="${escapeHtml(logoSrc)}" alt="" width="280" height="280" />`
    : '';
  return `
  <style>
    ${BASE_STYLE}
    .main {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 64px;
    }
    .logo {
      width: 280px;
      height: 280px;
      flex: none;
      border: 8px solid #ffffff;
      border-radius: 32px;
      object-fit: cover;
      background: #fcfaf2;
    }
    .text {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .brand {
      font-size: 112px;
      line-height: 1.1;
      font-weight: 700;
      letter-spacing: 4px;
      white-space: nowrap;
    }
    .tagline {
      font-size: ${OG_MIN_FONT_PX}px;
      line-height: 1.3;
      font-weight: 600;
      color: #cfe3ff;
    }
    .phrase { display: inline-block; }
    .foot { display: flex; justify-content: flex-end; }
  </style>
</head>
<body>
  <div class="card">
    <div class="main">
      ${logo}
      <div class="text">
        <div class="brand" data-og-text>${brand}</div>
        <div class="tagline" data-og-text>${tagline}</div>
      </div>
    </div>
    <div class="foot" data-og-row><span class="host" data-og-text>${host}</span></div>
  </div>
</body>`;
}

function renderArticleCard(
  spec: OgArticleCard,
  host: string,
  logoSrc: string | undefined,
): string {
  const { fontSize } = ogTitleLayout(spec.title);
  const title = ogTitleSegments(spec.title).map(escapeHtml).join('<wbr>');
  const byline = escapeHtml(spec.byline);
  const logo = logoSrc
    ? `<img class="avatar" src="${escapeHtml(logoSrc)}" alt="" width="80" height="80" />`
    : '';
  return `
  <style>
    ${BASE_STYLE}
    .main {
      flex: 1;
      display: flex;
      align-items: center;
      min-height: 0;
    }
    h1 {
      width: 100%;
      font-size: ${fontSize}px;
      line-height: 1.25;
      font-weight: 700;
      word-break: keep-all;
      overflow-wrap: anywhere;
      text-wrap: balance;
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 32px;
    }
    .who {
      display: flex;
      align-items: center;
      gap: 24px;
      font-size: ${OG_MIN_FONT_PX}px;
      line-height: 1.2;
      font-weight: 600;
      color: #cfe3ff;
      white-space: nowrap;
    }
    .avatar {
      width: 80px;
      height: 80px;
      flex: none;
      border: 4px solid #ffffff;
      border-radius: 50%;
      object-fit: cover;
      background: #fcfaf2;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="main"><h1 data-og-text data-og-title>${title}</h1></div>
    <div class="foot" data-og-row>
      <div class="who">${logo}<span data-og-text>${byline}</span></div>
      <span class="host" data-og-text>${host}</span>
    </div>
  </div>
</body>`;
}

export function renderOgCardHtml(
  spec: OgCardSpec,
  options: { logoSrc?: string } = {},
): string {
  const host = escapeHtml(hostOf(config.site.url));
  const body =
    spec.kind === 'default'
      ? renderDefaultCard(spec, host, options.logoSrc)
      : renderArticleCard(spec, host, options.logoSrc);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />${body}
</html>`;
}
