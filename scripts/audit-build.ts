import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '@huansite/config' with { type: 'json' };
import { hasEnglishAlternate } from '../web/app/lib/hreflang.ts';
import { localeFromPathname } from '../web/app/lib/locale.ts';
import { identityFor } from '../web/app/lib/locale-data.ts';
import {
  INDEX_ROBOTS,
  NOINDEX_FOLLOW_ROBOTS,
  NOINDEX_ROBOTS,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  robotsContent,
} from '../web/app/lib/meta.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  ENGLISH_OG_IMAGE,
  OG_IMAGES,
  pageCanonical,
  pages,
  sitemapPages,
} from '../web/app/lib/pages.ts';
import { posts } from '../web/app/lib/posts.ts';
import { siteIdentity } from '../web/app/lib/site-identity.ts';
import { siteNoindex, siteUrl } from '../web/app/lib/site-url.ts';
import { text as storyText } from '../web/app/routes/office-text.ts';
import { siteText } from '../web/app/routes/site-text.ts';
import { robotsTxt } from '../web/scripts/build/robots.ts';
import { auditAxe, auditSeo } from './audit/browser.ts';
import { crawlLinks } from './audit/crawl.ts';
import {
  ogDirectoryProblems,
  ogImageSizeProblems,
  ogMetaProblems,
} from './audit/og.ts';
import { builtRedirectsProblems, parseRedirects } from './audit/redirects.ts';
import { auditRendered, type RenderedTarget } from './audit/rendered.ts';
import {
  defaultUrlLeakProblems,
  robotsMetaProblems,
  siteUrlProblems,
} from './audit/site-mode.ts';
import { startStaticServer } from './audit/static.ts';

const clientDir = fileURLToPath(
  new URL('../web/build/client/', import.meta.url),
);

// 与构建读同一组 SITE_URL、SITE_NOINDEX。审计前要用同样的环境变量构建。
console.log(
  `审计模式：站点地址 ${siteUrl}，${siteNoindex ? '全站禁止收录（SITE_NOINDEX）' : '允许收录'}`,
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
  // 禁止收录的预览构建里 noindex 与 Disallow 是预期，跳过 Lighthouse 的可抓取项。
  const seo = await auditSeo(seoUrls, siteNoindex ? ['is-crawlable'] : []);
  const rendered = await auditRendered(renderedTargets(origin), {
    indexRobots: INDEX_ROBOTS,
    noindexRobots: NOINDEX_ROBOTS,
    noindexFollowRobots: NOINDEX_FOLLOW_ROBOTS,
    author: siteIdentity.legalName,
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

/**
 * 渲染后检查：sitemap 全部页面（含 /office 与 /office/chat）加一个 404。
 * SITE_NOINDEX 构建下 sitemap 页面也按 noindex 检查。
 */
function hreflangRule(
  path: string,
  article: boolean,
): 'pair' | 'zh-only' | 'none' {
  if (path.startsWith('/office')) return 'none';
  const englishAvailable = article ? articleHasEnglish(path) : undefined;
  return hasEnglishAlternate(path, englishAvailable) ? 'pair' : 'zh-only';
}

function sitemapRenderedTarget(
  origin: string,
  page: ReturnType<typeof sitemapPages>[number],
  englishAuthor: string,
): RenderedTarget {
  const english = localeFromPathname(page.path) === 'en';
  const article = page.ogType === 'article';
  return {
    url: joinUrl(origin, page.path),
    label: page.path,
    rules: {
      indexable: !siteNoindex,
      article,
      visibleH1: !page.path.startsWith('/office'),
      lang: english ? 'en' : 'zh-CN',
      hreflang: hreflangRule(page.path, article),
      canonical: pageCanonical(page),
      maxH2Chars: english ? 40 : undefined,
      author: english ? englishAuthor : undefined,
    },
  };
}

function renderedTargets(origin: string): RenderedTarget[] {
  const englishAuthor = identityFor('en').legalName;
  const untranslated = posts.filter((post) => post.enAvailable !== true);
  return [
    ...sitemapPages().map((page) =>
      sitemapRenderedTarget(origin, page, englishAuthor),
    ),
    ...untranslated.map((post) => ({
      url: joinUrl(origin, `/en/writing/${post.slug}`),
      label: `/en/writing/${post.slug}`,
      rules: {
        indexable: false,
        article: true,
        visibleH1: true,
        lang: 'en' as const,
        hreflang: 'zh-only' as const,
        canonical: canonical(`/writing/${post.slug}`),
        noindexFollow: !siteNoindex,
        maxH2Chars: 40,
        author: englishAuthor,
      },
    })),
    {
      url: `${origin}/missing-page`,
      label: '404',
      rules: {
        indexable: false,
        article: false,
        visibleH1: true,
        lang: 'zh-CN',
        hreflang: 'none',
      },
    },
  ];
}

async function checkPages(origin: string): Promise<string[]> {
  const failures: string[] = [];
  const extras = sitemapPages().filter(
    (page) => !pages.some((item) => item.path === page.path),
  );
  for (const page of [...pages, ...extras]) {
    const response = await fetch(joinUrl(origin, page.path));
    const html = await response.text();
    failures.push(...pageProblems(page, response.status, html));
  }
  for (const post of posts.filter((item) => item.enAvailable !== true)) {
    const path = `/en/writing/${post.slug}`;
    const response = await fetch(joinUrl(origin, path));
    const html = await response.text();
    failures.push(
      ...untranslatedArticleProblems(path, post.slug, response.status, html),
    );
  }
  return failures;
}

/** 预渲染会把 & < > " ' 写成实体。 */
function escapeHtmlText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;');
}

/** 审计按原文或实体两种形式匹配。 */
function htmlHasText(html: string, text: string): boolean {
  return html.includes(text) || html.includes(escapeHtmlText(text));
}

function pageProblems(
  page: (typeof pages)[number],
  status: number,
  html: string,
): string[] {
  const failures: string[] = [];
  const english = localeFromPathname(page.path) === 'en';
  if (status !== 200) failures.push(`${page.path} 状态 ${status}`);
  if (!html.includes(english ? 'lang="en"' : 'lang="zh-CN"')) {
    failures.push(`${page.path} 缺少 lang`);
  }
  if (
    !html.includes(`<title>${page.title}</title>`) &&
    !html.includes(`<title>${escapeHtmlText(page.title)}</title>`)
  ) {
    failures.push(`${page.path} 标题不是 ${page.title}`);
  }
  if (!html.includes(pageCanonical(page))) {
    failures.push(`${page.path} 缺少 canonical`);
  }
  if (!htmlHasText(html, page.description)) {
    failures.push(`${page.path} 缺少 description`);
  }
  failures.push(
    ...ogMetaProblems(
      page.path,
      html,
      absoluteUrl(page.ogImage.path),
      page.ogImage.alt,
    ),
    ...robotsMetaProblems(page.path, html, robotsContent(true)),
    ...siteUrlProblems(page.path, html, siteUrl),
    ...defaultUrlLeakProblems(page.path, html, siteUrl, config.site.url),
    ...hreflangHtmlProblems(
      page.path,
      html,
      page.ogType === 'article' ? articleHasEnglish(page.path) : undefined,
    ),
  );
  return failures;
}

function articleHasEnglish(path: string): boolean {
  const slug = path.split('/').at(-1);
  return posts.some((post) => post.slug === slug && post.enAvailable === true);
}

function hreflangHtmlProblems(
  path: string,
  html: string,
  englishAvailable?: boolean,
): string[] {
  const hasEn = /hreflang="en"/i.test(html);
  if (path.startsWith('/office')) {
    return hasEn ? [`${path} 不应输出 en hreflang`] : [];
  }
  const paired = hasEnglishAlternate(path, englishAvailable);
  if (!paired) {
    return hasEn ? [`${path} 缺英文稿时不应输出 en hreflang`] : [];
  }
  const missing = ['zh-CN', 'en', 'x-default'].filter(
    (lang) => !new RegExp(`hreflang="${lang}"`, 'i').test(html),
  );
  return missing.map((lang) => `${path} 缺少 hreflang ${lang}`);
}

function untranslatedArticleProblems(
  path: string,
  slug: string,
  status: number,
  html: string,
): string[] {
  const failures: string[] = [];
  if (status !== 200) failures.push(`${path} 状态 ${status}`);
  if (!html.includes('lang="en"')) failures.push(`${path} 缺少 lang`);
  if (!html.includes(canonical(`/writing/${slug}`))) {
    failures.push(`${path} canonical 应指向中文原文`);
  }
  if (/hreflang="en"/i.test(html)) {
    failures.push(`${path} 不应输出 en hreflang`);
  }
  failures.push(
    ...ogMetaProblems(
      path,
      html,
      absoluteUrl(ENGLISH_OG_IMAGE.path),
      ENGLISH_OG_IMAGE.alt,
    ),
    ...robotsMetaProblems(
      path,
      html,
      siteNoindex ? NOINDEX_ROBOTS : NOINDEX_FOLLOW_ROBOTS,
    ),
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
  const sw = await fetch(`${origin}/sw.js`);
  const swText = await sw.text();
  return [
    ...statusProblems(
      missing.status,
      missingHtml,
      robots,
      sitemap,
      llms.status,
      llmsText,
    ),
    ...serviceWorkerProblems(sw.status, swText),
    ...ogMetaProblems(
      '404',
      missingHtml,
      absoluteUrl(DEFAULT_OG_IMAGE.path),
      DEFAULT_OG_IMAGE.alt,
    ),
    ...robotsMetaProblems('404', missingHtml, NOINDEX_ROBOTS),
    ...siteUrlProblems('404', missingHtml, siteUrl),
    ...Object.entries({
      '404': missingHtml,
      'robots.txt': robots,
      'sitemap.xml': sitemap,
      'llms.txt': llmsText,
    }).flatMap(([label, text]) =>
      defaultUrlLeakProblems(label, text, siteUrl, config.site.url),
    ),
    ...footerProblems(home),
    ...(await ogImageProblems(origin)),
    ...(await letterProblems(origin, office)),
    ...(await redirectsProblems()),
  ];
}

/** web/public/_redirects 语法正确，并原样输出到构建产物根目录。 */
async function redirectsProblems(): Promise<string[]> {
  const source = await readFile(
    new URL('../web/public/_redirects', import.meta.url),
    'utf8',
  );
  const built = await readFile(join(clientDir, '_redirects'), 'utf8').catch(
    () => undefined,
  );
  return [
    ...parseRedirects(source).problems,
    ...builtRedirectsProblems(source, built),
  ];
}

/** 静态 OG 图：可访问、是 1200×630 PNG，构建产物的 og/ 目录里没有别的文件。 */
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
  const expectedRobots = robotsTxt(siteUrl, siteNoindex);
  if (robots !== expectedRobots) {
    failures.push(
      `robots.txt 是 ${JSON.stringify(robots)}，应为 ${JSON.stringify(expectedRobots)}`,
    );
  }
  for (const page of sitemapPages()) {
    if (!sitemap.includes(canonical(page.path))) {
      failures.push(`sitemap 缺少 ${page.path}`);
    }
  }
  if (sitemap.includes('/404')) failures.push('sitemap 含有 404');
  failures.push(...englishSitemapProblems(sitemap));
  if (llmsStatus !== 200 || !llmsText.includes(siteIdentity.name)) {
    failures.push(`llms.txt 异常（状态 ${llmsStatus}）`);
  }
  return failures;
}

function englishSitemapProblems(sitemap: string): string[] {
  const failures: string[] = [];
  if (sitemap.includes('/en/office')) failures.push('sitemap 含有 /en/office');
  for (const post of posts.filter((item) => item.enAvailable !== true)) {
    if (sitemap.includes(`/en/writing/${post.slug}`)) {
      failures.push(`sitemap 含有未翻译文章 /en/writing/${post.slug}`);
    }
  }
  return failures;
}

function serviceWorkerProblems(status: number, source: string): string[] {
  const failures: string[] = [];
  if (status !== 200) failures.push(`/sw.js 状态 ${status}`);
  if (source.includes('__SW_VERSION__')) {
    failures.push('/sw.js 仍含未替换的版本占位符');
  }
  if (!source.includes("const VERSION = '")) {
    failures.push('/sw.js 缺少构建版本');
  }
  return failures;
}

function footerProblems(html: string): string[] {
  const expected = [
    siteIdentity.github,
    siteIdentity.x,
    siteIdentity.emailLink,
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
  return [siteIdentity.github, siteIdentity.x]
    .filter((href) => !external.includes(href))
    .map((href) => `爬虫未发现 ${href}`);
}

function joinUrl(origin: string, path: string): string {
  return path === '/' ? `${origin}/` : `${origin}${path}`;
}
