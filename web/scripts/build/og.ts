/**
 * 依赖输入：config.json、posts.ts、pages.ts。
 * 目标输出：全站 1200×630 OG 分享图清单与渲染用 HTML 模板。
 * 任务边界：只导出纯函数，不启动浏览器、不读写文件系统。
 */

import { DEFAULT_OG_IMAGE, postOgImagePath } from '../../app/lib/pages.ts';
import { sortedPosts } from '../../app/lib/posts.ts';
import config from '../../config.json' with { type: 'json' };

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export type OgCardSpec = {
  /** 相对于 web/public 的输出路径，例如 og/default.png。 */
  readonly filePath: string;
  readonly badge: string;
  readonly title: string;
  readonly subtitle: string;
  readonly footerNote: string;
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function ogCardSpecs(): OgCardSpec[] {
  const { name, person } = config.site;
  return [
    {
      filePath: DEFAULT_OG_IMAGE.replace(/^\//, ''),
      badge: '官方网站',
      title: '独立开发、开源项目与文章',
      subtitle: `负责人${person}在广州做独立开发。公开开源项目、技术文章，以及一间可以走进去的办公室。`,
      footerNote: '开源项目 | 技术文章 | 线上办公室',
    },
    ...sortedPosts.map((post) => ({
      filePath: postOgImagePath(post).replace(/^\//, ''),
      badge: '技术文章',
      title: post.title,
      subtitle: post.description,
      footerNote: post.publishedAt ? `${name} | ${post.publishedAt}` : name,
    })),
  ];
}

export function renderOgCardHtml(
  spec: OgCardSpec,
  options: { logoSrc?: string } = {},
): string {
  const siteName = escapeHtml(config.site.name);
  const host = escapeHtml(hostOf(config.site.url));
  const badge = escapeHtml(spec.badge);
  const title = escapeHtml(spec.title);
  const subtitle = escapeHtml(spec.subtitle);
  const footerNote = escapeHtml(spec.footerNote);
  const titleSize = spec.title.length > 16 ? 48 : 56;
  const markHtml = options.logoSrc
    ? `<img class="mark-img" src="${escapeHtml(options.logoSrc)}" alt="${siteName}" width="56" height="56" />`
    : `<div class="mark">${siteName.slice(0, 2)}</div>`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${OG_WIDTH}px;
      height: ${OG_HEIGHT}px;
      overflow: hidden;
      background: #ffffff;
      color: #1a1a1a;
      font-family: "PingFang SC", "Hiragino Sans GB", "Heiti SC", "Noto Sans CJK SC", "Microsoft YaHei", Verdana, sans-serif;
    }
    .card {
      width: ${OG_WIDTH}px;
      height: ${OG_HEIGHT}px;
      display: flex;
      flex-direction: column;
      border: 6px solid #002f6c;
      background: #ffffff;
    }
    .strip {
      background: #001f4d;
      color: #cfe3ff;
      font-size: 20px;
      padding: 10px 44px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      letter-spacing: 0.04em;
    }
    .masthead {
      background: #002f6c;
      color: #ffffff;
      padding: 20px 44px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 5px solid #ff9a1a;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .mark, .mark-img {
      width: 56px;
      height: 56px;
      border: 3px solid #ffffff;
      border-radius: 6px;
      display: block;
    }
    .mark {
      background: #ff9a1a;
      color: #1a1200;
      font: 700 22px/1 Verdana, Tahoma, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mark-img {
      object-fit: cover;
    }
    .brand-name {
      font-size: 38px;
      font-weight: 700;
      letter-spacing: 2px;
    }
    .badge {
      background: #0a4a9e;
      color: #ffffff;
      border: 2px solid #7aa7d9;
      padding: 8px 20px;
      font-size: 22px;
      font-weight: 700;
    }
    .body {
      flex: 1;
      padding: 40px 44px 32px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 24px;
      background: linear-gradient(180deg, #f0f6fc 0%, #ffffff 34%);
    }
    .bar {
      width: 84px;
      height: 6px;
      background: #ff9a1a;
    }
    h1 {
      font-size: ${titleSize}px;
      line-height: 1.24;
      color: #002f6c;
      font-weight: 700;
    }
    .subtitle {
      font-size: 25px;
      line-height: 1.55;
      color: #333333;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .footer {
      background: #002f6c;
      color: #e8f0fb;
      border-top: 4px solid #ff9a1a;
      padding: 16px 44px;
      font-size: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .host {
      color: #ffd08a;
      font-weight: 700;
      font-family: Verdana, Tahoma, sans-serif;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="strip">
      <span>独立开发 / 开源 / 文章</span>
      <span>${host}</span>
    </div>
    <div class="masthead">
      <div class="brand">
        ${markHtml}
        <div class="brand-name">${siteName}</div>
      </div>
      <div class="badge">${badge}</div>
    </div>
    <div class="body">
      <div class="bar"></div>
      <h1>${title}</h1>
      <p class="subtitle">${subtitle}</p>
    </div>
    <div class="footer">
      <span>${footerNote}</span>
      <span class="host">${host}</span>
    </div>
  </div>
</body>
</html>`;
}
