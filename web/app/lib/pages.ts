/**
 * 依赖输入：site-meta.ts 与 site-meta-en.ts（静态页清单与规范地址）、catalog.ts（项目最新提交日期）、
 *   posts.ts 与 locale-data.ts（文章清单、英文稿是否可用与发布日期）、date.ts（构建日期）。
 * 目标输出：全站预渲染页面清单、官网导航与办公室导航清单、规范地址 canonical、每页的 OG 分享图、
 *   以及带 lastmod 的 sitemap.xml 正文（含英文静态页、英文办公室入口与有英文稿的文章，不含缺译文章）。
 * 任务边界：只做页面元信息与清单计算，不读写文件、不渲染界面。
 */
import {
  catalog,
  formatDate,
  githubData,
  latestCommitDate,
} from './catalog.ts';
import { BUILD_DATE } from './date.ts';
import { localizePathname } from './locale.ts';
import { identityFor, sortedPostsFor } from './locale-data.ts';
import {
  latestPostDate,
  officePostPath,
  postDocumentTitle,
  postModifiedAt,
  postPath,
  sortedPosts,
} from './posts.ts';
import { clipDisplayWidth, fitEnglishArticleTitle } from './seo-text.ts';
import { siteIdentity } from './site-identity.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  OFFICE_OG_IMAGE,
  type OfficeNavItem,
  type OgImage,
  officeNavItems,
  pageCanonical,
  type StaticPageMeta,
  siteUrl,
  staticPages,
} from './site-meta.ts';
import {
  ENGLISH_OG_IMAGE,
  englishOfficePages,
  englishStaticPages,
} from './site-meta-en.ts';

/** 全部 OG 图，构建产物的 og/ 目录只应包含这些文件。 */
export const OG_IMAGES: readonly OgImage[] = [
  DEFAULT_OG_IMAGE,
  ENGLISH_OG_IMAGE,
  OFFICE_OG_IMAGE,
];

export {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  ENGLISH_OG_IMAGE,
  OFFICE_OG_IMAGE,
  type OfficeNavItem,
  officeNavItems,
  pageCanonical,
  siteUrl,
};

export type Page = StaticPageMeta & {
  /** sitemap lastmod（YYYY-MM-DD）。 */
  readonly lastmod: string;
};

const siteName = siteIdentity.name;

export const defaultLastmod: string =
  formatDate(githubData.generatedAt) ?? BUILD_DATE;

const projectsLastmod: string = latestCommitDate(catalog) ?? defaultLastmod;
const writingLastmod: string = latestPostDate(sortedPosts) ?? defaultLastmod;

function lastmodForStaticPage(path: string): string {
  if (path === '/projects' || path === '/office/projects') {
    return projectsLastmod;
  }
  if (path === '/writing') return writingLastmod;
  return defaultLastmod;
}

function withLastmod(meta: StaticPageMeta): Page {
  return { ...meta, lastmod: lastmodForStaticPage(meta.path) };
}

const staticMap = new Map(staticPages.map((p) => [p.path, p]));

function requireStatic(path: string): Page {
  const found = staticMap.get(path);
  if (!found) throw new Error(`Missing static page metadata: ${path}`);
  return withLastmod(found);
}

export const pages: readonly Page[] = [
  requireStatic('/'),
  requireStatic('/about'),
  requireStatic('/businesses'),
  requireStatic('/projects'),
  requireStatic('/writing'),
  requireStatic('/privacy'),
  ...sortedPosts.map(
    (post): Page => ({
      path: postPath(post),
      title: postDocumentTitle(post, siteName),
      description: post.metaDescription,
      shortDescription: post.shortDescription,
      inSitemap: true,
      lastmod: postModifiedAt(post) ?? defaultLastmod,
      ogType: 'article',
      ogImage: DEFAULT_OG_IMAGE,
    }),
  ),
  requireStatic('/office'),
  requireStatic('/office/floor'),
  requireStatic('/office/chat'),
  requireStatic('/office/projects'),
  ...sortedPosts.map(
    (post): Page => ({
      path: officePostPath(post),
      title: `${post.title} - 办公室 - ${siteName}`,
      description: post.metaDescription,
      shortDescription: post.shortDescription,
      canonicalPath: postPath(post),
      inSitemap: false,
      lastmod: postModifiedAt(post) ?? defaultLastmod,
      ogType: 'article',
      ogImage: DEFAULT_OG_IMAGE,
    }),
  ),
];

export function navPages(): Page[] {
  return pages.filter((page) => page.navLabel);
}

function englishArticlePages(): Page[] {
  const siteName = identityFor('en').name;
  return sortedPostsFor('en')
    .filter((post) => post.enAvailable === true)
    .map(
      (post): Page => ({
        path: localizePathname(postPath(post), 'en'),
        title: fitEnglishArticleTitle(post.seoTitle ?? post.title, siteName),
        description: clipDisplayWidth(post.metaDescription, 160),
        shortDescription: post.shortDescription,
        inSitemap: true,
        lastmod: postModifiedAt(post) ?? defaultLastmod,
        ogType: 'article',
        ogImage: ENGLISH_OG_IMAGE,
      }),
    );
}

function englishSitemapPages(): Page[] {
  return [
    ...englishStaticPages.map((page) => ({
      ...page,
      lastmod: lastmodForStaticPage(
        page.path === '/en' ? '/' : page.path.slice('/en'.length),
      ),
    })),
    ...englishOfficePages
      .filter((page) => page.inSitemap)
      .map((page) => ({
        ...page,
        lastmod: lastmodForStaticPage(page.path.slice('/en'.length)),
      })),
    ...englishArticlePages(),
  ];
}

export function sitemapPages(): Page[] {
  return [...pages.filter((page) => page.inSitemap), ...englishSitemapPages()];
}

export function pageByPath(path: string): Page | undefined {
  return pages.find((page) => page.path === path);
}

export function prerenderPaths(): string[] {
  const zhPaths = pages.map((page) => page.path);
  const enPaths = zhPaths.map((path) => (path === '/' ? '/en' : `/en${path}`));
  return [...zhPaths, ...enPaths, '/404'];
}

export function sitemapXml(): string {
  const body = sitemapPages()
    .map(
      (page) =>
        `  <url>\n    <loc>${canonical(page.path)}</loc>\n    <lastmod>${page.lastmod}</lastmod>\n  </url>`,
    )
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    '</urlset>',
    '',
  ].join('\n');
}
