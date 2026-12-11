import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
} from '../web/app/lib/meta.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  OG_IMAGES,
  pageCanonical,
  pages,
  sitemapPages,
} from '../web/app/lib/pages.ts';
import { siteText } from '../web/app/routes/site-text.ts';
import { text as storyText } from '../web/app/routes/text.ts';
import config from '../web/config.json' with { type: 'json' };
import { auditAxe, auditSeo } from './audit/browser.ts';
import { crawlLinks } from './audit/crawl.ts';
import {
  ogDirectoryProblems,
  ogImageSizeProblems,
  ogMetaProblems,
} from './audit/og.ts';
import { auditRendered, type RenderedTarget } from './audit/rendered.ts';
import { startStaticServer } from './audit/static.ts';

const clientDir = fileURLToPath(
  new URL('../web/build/client/', import.meta.url),
);

const server = await startStaticServer(clientDir);
try {
  const failures = await audit(server.url);
  if (failures.length > 0) {
    for (const failure of failures) console.error(failure);
    process.exitCode = 1;
  }
} finally {
  await server.close();
}

async function audit(origin: string): Promise<string[]> {
  const pagesResult = await checkPages(origin);
  const extras = await checkExtras(origin);
  const crawled = await crawlLinks(origin);
  const urls = pages.map((page) => joinUrl(origin, page.path));
  const seoUrls = sitemapPages().map((page) => joinUrl(origin, page.path));
  const axe = await auditAxe([...urls, `${origin}/missing-page`], origin);
  const seo = await auditSeo(seoUrls);
  const rendered = await auditRendered(renderedTargets(origin), {
    indexRobots: INDEX_ROBOTS,
    noindexRobots: NOINDEX_ROBOTS,
    author: config.site.person,
  });
  for (const warning of rendered.warnings) console.warn(`警告：${warning}`);
  return [
    ...pagesResult,
    ...extras,
    ...crawled.broken.map(
      (item) => `${item.from} -> ${item.path} 状态 ${item.status}`,
    ),
    ...missingProfiles(crawled.external),
    ...axe,
    ...seo,
    ...rendered.failures,
  ];
}

/** 渲染后检查：sitemap 全部页面（含 /office 与 /office/chat）加一个 404。 */
function renderedTargets(origin: string): RenderedTarget[] {
  return [
    ...sitemapPages().map((page) => ({
      url: joinUrl(origin, page.path),
      label: page.path,
      rules: {
        indexable: true,
        article: page.ogType === 'article',
        visibleH1: !page.path.startsWith('/office'),
      },
    })),
    {
      url: `${origin}/missing-page`,
      label: '404',
      rules: { indexable: false, article: false, visibleH1: true },
    },
  ];
}

async function checkPages(origin: string): Promise<string[]> {
  const failures: string[] = [];
  for (const page of pages) {
    const response = await fetch(joinUrl(origin, page.path));
    const html = await response.text();
    failures.push(...pageProblems(page, response.status, html));
  }
  return failures;
}

function pageProblems(
  page: (typeof pages)[number],
  status: number,
  html: string,
): string[] {
  const failures: string[] = [];
  if (status !== 200) failures.push(`${page.path} 状态 ${status}`);
  if (!html.includes('lang="zh-CN"')) failures.push(`${page.path} 缺少 lang`);
  if (!html.includes(`<title>${page.title}</title>`)) {
    failures.push(`${page.path} 标题不是 ${page.title}`);
  }
  if (!html.includes(pageCanonical(page))) {
    failures.push(`${page.path} 缺少 canonical`);
  }
  if (!html.includes(page.description)) {
    failures.push(`${page.path} 缺少 description`);
  }
  failures.push(
    ...ogMetaProblems(page.path, html, absoluteUrl(page.ogImage.path)),
  );
  return failures;
}

async function checkExtras(origin: string): Promise<string[]> {
  const missing = await fetch(`${origin}/missing-page`);
  const missingHtml = await missing.text();
  const robots = await (await fetch(`${origin}/robots.txt`)).text();
  const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
  const llms = await fetch(`${origin}/llms.txt`);
  const llmsText = await llms.text();
  const home = await (await fetch(`${origin}/`)).text();
  const office = await (await fetch(`${origin}/office`)).text();
  return [
    ...statusProblems(
      missing.status,
      missingHtml,
      robots,
      sitemap,
      llms.status,
      llmsText,
    ),
    ...ogMetaProblems('404', missingHtml, absoluteUrl(DEFAULT_OG_IMAGE.path)),
    ...footerProblems(home),
    ...(await ogImageProblems(origin)),
    ...(await letterProblems(origin, office)),
  ];
}

/** 两张静态 OG 图：可访问、是 1200×630 PNG，构建产物的 og/ 目录里没有别的文件。 */
async function ogImageProblems(origin: string): Promise<string[]> {
  const failures: string[] = [];
  const expected = {
    width: Number(OG_IMAGE_WIDTH),
    height: Number(OG_IMAGE_HEIGHT),
  };
  for (const image of OG_IMAGES) {
    const res = await fetch(`${origin}${image.path}`);
    if (res.status !== 200) {
      failures.push(`OG 图 ${image.path} 状态 ${res.status}`);
      continue;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    failures.push(...ogImageSizeProblems(image.path, bytes, expected));
  }
  const files = await readdir(join(clientDir, 'og'));
  failures.push(
    ...ogDirectoryProblems(
      files,
      OG_IMAGES.map((image) => image.path.replace(/^\/og\//, '')),
    ),
  );
  return failures;
}

function statusProblems(
  status: number,
  html: string,
  robots: string,
  sitemap: string,
  llmsStatus: number,
  llmsText: string,
): string[] {
  const failures: string[] = [];
  if (status !== 404) failures.push(`缺失路径状态 ${status}`);
  if (!html.includes(siteText.notFoundTitle)) failures.push('404 页缺少标题');
  if (!robots.includes(`Sitemap: ${config.site.url}/sitemap.xml`)) {
    failures.push('robots.txt 缺少 sitemap');
  }
  for (const page of sitemapPages()) {
    if (!sitemap.includes(canonical(page.path))) {
      failures.push(`sitemap 缺少 ${page.path}`);
    }
  }
  if (sitemap.includes('/404')) failures.push('sitemap 含有 404');
  if (llmsStatus !== 200 || !llmsText.includes(config.site.name)) {
    failures.push(`llms.txt 异常（状态 ${llmsStatus}）`);
  }
  return failures;
}

function footerProblems(html: string): string[] {
  const expected = [
    config.site.github,
    config.site.x,
    `mailto:${config.site.email}`,
  ];
  return expected
    .filter((href) => !html.includes(href))
    .map((href) => `页脚缺少 ${href}`);
}

/** 预渲染的 /office 静态入口：手写原稿图片存在，委托信原文仍是可读取的文字。 */
async function letterProblems(
  origin: string,
  officeHtml: string,
): Promise<string[]> {
  const failures: string[] = [];
  const letterAssets = [
    '/letter/handwritten-464.avif',
    '/letter/handwritten-928.avif',
    '/letter/handwritten-464.png',
    '/letter/handwritten-928.png',
  ];
  for (const asset of letterAssets) {
    const res = await fetch(`${origin}${asset}`);
    if (res.status !== 200)
      failures.push(`委托信手写图 ${asset} 状态 ${res.status}`);
  }
  if (!officeHtml.includes('/letter/handwritten-928.avif')) {
    failures.push('/office 静态入口没有引用委托信手写图');
  }
  const plain = officeHtml.replace(/<[^>]+>/g, '');
  for (const line of storyText.letter.split('\n')) {
    if (line && !plain.includes(line)) {
      failures.push(`/office 静态入口缺少委托信原文：${line}`);
    }
  }
  return failures;
}

function missingProfiles(external: string[]): string[] {
  return [config.site.github, config.site.x]
    .filter((href) => !external.includes(href))
    .map((href) => `爬虫未发现 ${href}`);
}

function joinUrl(origin: string, path: string): string {
  return path === '/' ? `${origin}/` : `${origin}${path}`;
}
