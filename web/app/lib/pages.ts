/**
 * 依赖输入：#config（web/config.json）、catalog.ts（项目数量与最新提交日期）、posts.ts（长文清单）。
 * 目标输出：全站预渲染页面清单、官网导航与 3D 导航清单、规范地址 canonical、OG 分享图路径、
 *   以及带 lastmod 的 sitemap.xml 正文。
 * 任务边界：只做页面元信息与清单计算，不读写文件、不渲染界面。
 */
import config from '#config' with { type: 'json' };
import {
  catalog,
  formatDate,
  githubData,
  latestCommitDate,
} from './catalog.ts';
import { officePostPath, type Post, postPath, posts } from './posts.ts';

export const siteUrl = config.site.url;

export const DEFAULT_OG_IMAGE = '/og/default.png';

export function postOgImagePath(post: Pick<Post, 'slug'>): string {
  return `/og/writing-${post.slug}.png`;
}

export type Page = {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** 规范地址对应的站内路径，缺省与 path 相同。重复内容的 3D 页面指向官网对应页。 */
  readonly canonicalPath?: string;
  /** 是否收入 sitemap.xml。官网页面与 /office 为 true，其余 3D 子页为 false。 */
  readonly inSitemap: boolean;
  /** sitemap lastmod（YYYY-MM-DD）。 */
  readonly lastmod: string;
  /** 官网主导航显示文案。 */
  readonly navLabel?: string;
  /** 是否在官网主导航中作为 3D 办公室突出入口。 */
  readonly navAccent?: boolean;
  readonly ogType?: 'website' | 'article';
  readonly ogImage: string;
  readonly ogImageAlt: string;
};

export type OfficeNavItem = {
  readonly path: string;
  readonly label: string;
};

const person = config.site.person;
const siteName = config.site.name;
const projectCount = catalog.length;
const postCount = posts.length;

export const defaultLastmod: string =
  formatDate(githubData.generatedAt) ?? '2026-12-08';

const projectsLastmod: string = latestCommitDate(catalog) ?? defaultLastmod;

export const pages: readonly Page[] = [
  {
    path: '/',
    title: `${siteName} - 独立开发、开源项目与长文`,
    description: `${siteName}：创始人${person}在广州做独立开发。这里有 ${projectCount} 个开源项目、${postCount} 篇长文，还有一间可以走进去的 3D 办公室，前台小码在那里接待访客。`,
    inSitemap: true,
    lastmod: defaultLastmod,
    navLabel: '首页',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${siteName}官网：独立开发、开源项目与长文`,
  },
  {
    path: '/about',
    title: `关于我 - ${siteName}`,
    description: `「${siteName}」创始人${person}的介绍：他是谁、做什么、价值观与方法论，以及前台员工小码和联系方式。`,
    inSitemap: true,
    lastmod: defaultLastmod,
    navLabel: '关于我',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `关于我 - ${siteName}`,
  },
  {
    path: '/projects',
    title: `开源项目 - ${siteName}`,
    description: `${siteName}的 ${projectCount} 个开源项目：名称、简介、分类、语言、最后提交日期和 GitHub 链接。`,
    inSitemap: true,
    lastmod: projectsLastmod,
    navLabel: '项目',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `开源项目 - ${siteName}`,
  },
  {
    path: '/writing',
    title: `长文 - ${siteName}`,
    description: `${siteName}的 ${postCount} 篇长文列表，涵盖独立开发、技术栈选择、声明式编程与编程语言观察。`,
    inSitemap: true,
    lastmod: defaultLastmod,
    navLabel: '长文',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `长文 - ${siteName}`,
  },
  ...posts.map(
    (post): Page => ({
      path: postPath(post),
      title: `${post.title} - ${siteName}`,
      description: post.description,
      inSitemap: true,
      lastmod: post.updatedAt ?? post.publishedAt ?? defaultLastmod,
      ogType: 'article',
      ogImage: postOgImagePath(post),
      ogImageAlt: `${post.title} - ${siteName}`,
    }),
  ),
  {
    path: '/office',
    title: `3D 办公室 - ${siteName}`,
    description: `走进${person}的 3D 数字办公室：从深夜工位钻进开放式办公室，逛业务工位、找前台小码对话、翻看项目电脑。`,
    inSitemap: true,
    lastmod: defaultLastmod,
    navLabel: '3D 办公室',
    navAccent: true,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `3D 办公室 - ${siteName}`,
  },
  {
    path: '/office/floor',
    title: `办公室大厅 - ${siteName}`,
    description: `${person}的开放式 3D 办公室。每项业务一位数字员工，点一下就能看业务简介和站点。`,
    canonicalPath: '/office',
    inSitemap: false,
    lastmod: defaultLastmod,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `3D 办公室 - ${siteName}`,
  },
  {
    path: '/office/chat',
    title: `前台小码对话 - ${siteName}`,
    description: `在 3D 办公室前台和接待员小码对话，问问${person}、业务和开源项目，或者从这里读长文。`,
    canonicalPath: '/office/chat',
    inSitemap: false,
    lastmod: defaultLastmod,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `前台小码对话 - ${siteName}`,
  },
  {
    path: '/office/projects',
    title: `项目电脑 - ${siteName}`,
    description: `3D 办公室前台旁的项目电脑。${person}的开源项目排在一个访达窗口里，可按分组和语言筛选。`,
    canonicalPath: '/projects',
    inSitemap: false,
    lastmod: projectsLastmod,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `开源项目 - ${siteName}`,
  },
  ...posts.map(
    (post): Page => ({
      path: officePostPath(post),
      title: `${post.title} - 3D 办公室 - ${siteName}`,
      description: post.description,
      canonicalPath: postPath(post),
      inSitemap: false,
      lastmod: post.updatedAt ?? post.publishedAt ?? defaultLastmod,
      ogType: 'article',
      ogImage: postOgImagePath(post),
      ogImageAlt: `${post.title} - ${siteName}`,
    }),
  ),
];

export const officeNavItems: readonly OfficeNavItem[] = [
  { path: '/office/floor', label: '办公室' },
  { path: '/office/chat', label: '对话' },
  { path: '/office/projects', label: '项目' },
];

export function navPages(): Page[] {
  return pages.filter((page) => page.navLabel);
}

export function sitemapPages(): Page[] {
  return pages.filter((page) => page.inSitemap);
}

export function pageByPath(path: string): Page | undefined {
  return pages.find((page) => page.path === path);
}

export function canonical(path: string): string {
  if (path === '/') return `${siteUrl}/`;
  return `${siteUrl}${path}`;
}

export function pageCanonical(
  page: Pick<Page, 'path' | 'canonicalPath'>,
): string {
  return canonical(page.canonicalPath ?? page.path);
}

export function absoluteUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

export function prerenderPaths(): string[] {
  return [...pages.map((page) => page.path), '/404'];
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
