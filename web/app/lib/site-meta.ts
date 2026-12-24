/**
 * 依赖输入：site-identity.ts（内容仓的站名、法定名、对外称呼与前台接待员）、
 *   site-url.ts（构建期解析出的站点基准地址）。
 * 目标输出：零大数据依赖的静态页面元信息（标题、长描述、短描述）、官网与办公室导航清单、
 *   规范地址 canonical 与两张静态 OG 分享图（书桌图、办公室室内图）的路径和替代文本。
 * 任务边界：页面级 title / description 模板留在本文件，只插值站点身份字段；
 *   不导入文章正文、项目白名单或 GitHub 快照，供运行时路由与共享外壳轻量引用；
 *   带 lastmod 的完整页面清单与 sitemap 生成仍在 pages.ts。
 */
import { siteIdentity } from './site-identity.ts';
import { siteUrl } from './site-url.ts';

export { siteUrl };

const siteName = siteIdentity.name;
const person = siteIdentity.person;
const receptionist = siteIdentity.receptionist;

/** web/public/og/ 下手工制作的 1200×630 PNG 分享图。 */
export type OgImage = {
  /** 站内路径，同时用于 og:image 与 twitter:image。 */
  readonly path: string;
  /** og:image:alt 与 twitter:image:alt。 */
  readonly alt: string;
};

/** 书桌图：官网、文章页、404 与 /office 入口。 */
export const DEFAULT_OG_IMAGE: OgImage = {
  path: '/og/default.png',
  alt: `${siteName}的夜间书桌与显示器`,
};

/** 办公室室内图：/office 下的 3D 子页（文章阅读页除外）。 */
export const OFFICE_OG_IMAGE: OgImage = {
  path: '/og/office.png',
  alt: `${siteName}的 3D 线上办公室室内`,
};

/** 全部 OG 图，构建产物的 og/ 目录只应包含这些文件。 */
export const OG_IMAGES: readonly OgImage[] = [
  DEFAULT_OG_IMAGE,
  OFFICE_OG_IMAGE,
];

export type StaticPageMeta = {
  readonly path: string;
  /** 页面 title，同时用作 og:title 与 twitter:title。 */
  readonly title: string;
  /** 长描述：meta description、JSON-LD 与 llms.txt 的页面说明。 */
  readonly description: string;
  /** 短描述：og:description 与 twitter:description。 */
  readonly shortDescription: string;
  /** 规范地址对应的站内路径，缺省与 path 相同。重复内容的 3D 页面指向官网对应页。 */
  readonly canonicalPath?: string;
  /** 是否收入 sitemap.xml。官网页面、/office 与 /office/chat 为 true，其余 3D 子页为 false。 */
  readonly inSitemap: boolean;
  /** 官网主导航显示文案。 */
  readonly navLabel?: string;
  readonly ogType?: 'website' | 'article';
  readonly ogImage: OgImage;
};

export type OfficeNavItem = {
  readonly path: string;
  readonly label: string;
};

export const staticPages: readonly StaticPageMeta[] = [
  {
    path: '/',
    title: `${siteName} - 独立开发者${siteIdentity.legalName}的数字空间`,
    description: `${person}是一名独立开发者，这里收录他的开源项目和技术博客文章，还有一间可以走进去逛逛、和前台${receptionist}聊天的线上办公室。`,
    shortDescription: `独立开发者${person}的开源项目与技术博客，还有一间线上办公室。`,
    inSitemap: true,
    navLabel: '首页',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/about',
    title: `关于${person}的经历与业务 - ${siteName}`,
    description: `这里介绍${person}的个人经历、正在做的业务与能力、一直坚持的技术信仰，以及前台${receptionist}的来历和各种联系方式，想认识${person}可以从这里开始。`,
    shortDescription: `认识一下${person}，看看他的经历、业务和技术信仰。`,
    inSitemap: true,
    navLabel: '关于',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/businesses',
    title: `已上线业务与在线产品 - ${siteName}`,
    description: `${person}已经上线的业务和在线产品都列在这里，每项都写了状态、简介和访问入口，可以按标签浏览，点进去就能打开对应站点。`,
    shortDescription: `${person}已上线的业务与在线产品，可按标签浏览。`,
    inSitemap: true,
    navLabel: '业务',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/projects',
    title: `开源项目与独立开发作品集 - ${siteName}`,
    description: `${person}这些年公开的开源项目都整理在这里，从 Go 后端、前端页面到各种顺手写的小工具都有，每个项目都配了中文简介，点进去就能到 GitHub 看源码。`,
    shortDescription: `${person}公开的开源项目，每个都有中文简介。`,
    inSitemap: true,
    navLabel: '项目',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/writing',
    title: `技术文章与独立开发笔记 - ${siteName}`,
    description: `${person}写的技术文章都在这里，聊用 Agent 写代码的体会、自己常用的技术栈、声明式编程的思路，还有几门编程语言的发展史和他的使用感受。`,
    shortDescription: `${person}写的技术文章，聊 Agent、技术栈和编程语言。`,
    inSitemap: true,
    navLabel: '文章',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/privacy',
    title: `隐私政策与访问统计说明 - ${siteName}`,
    description: `这篇隐私政策说明${siteName}使用了哪些访问统计工具、会收集哪些数据、这些数据用来做什么、你怎样退出统计，以及有问题可以写信联系的邮箱。`,
    shortDescription: `${siteName}的隐私政策，说明访问统计收集哪些数据。`,
    inSitemap: true,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/office',
    title: `线上 3D 办公室与${receptionist}前台 - ${siteName}`,
    description: `走进${person}的线上办公室，这是一个可以自由探索的三维场景，你可以逛逛各个业务工位，到前台找${receptionist}聊聊天，再翻翻项目电脑里的开源项目。`,
    shortDescription: `走进${person}的线上办公室，逛逛工位，和前台${receptionist}聊聊。`,
    inSitemap: true,
    navLabel: '办公室',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
  },
  {
    path: '/office/floor',
    title: `办公室大厅 - ${siteName}`,
    description: `这是${person}的开放式办公室，每项业务都有一位数字员工守着工位，点一下就能看到业务简介，还能顺路去前台找${receptionist}聊聊天。`,
    shortDescription: `逛逛${person}的开放式办公室，看看每项业务的数字员工。`,
    canonicalPath: '/office',
    inSitemap: false,
    ogType: 'website',
    ogImage: OFFICE_OG_IMAGE,
  },
  {
    path: '/office/chat',
    title: `和 AI 前台${receptionist}对话 - ${siteName}`,
    description: `在办公室前台和${receptionist}对话，可以问问${person}是谁、平时在忙些什么，也可以请它帮你推荐一篇文章或者一个开源项目，想到什么都可以问。`,
    shortDescription: `到前台和${receptionist}聊聊${person}、他的业务和开源项目。`,
    canonicalPath: '/office/chat',
    inSitemap: true,
    ogType: 'website',
    ogImage: OFFICE_OG_IMAGE,
  },
  {
    path: '/office/projects',
    title: `项目电脑 - ${siteName}`,
    description: `办公室前台旁边有一台项目电脑，${person}的开源项目都排在里面的访达窗口里，可以按标签筛选，点开就能看到简介和源码链接。`,
    shortDescription: `到前台旁的项目电脑上，翻翻${person}的开源项目。`,
    canonicalPath: '/projects',
    inSitemap: false,
    ogType: 'website',
    ogImage: OFFICE_OG_IMAGE,
  },
];

export const siteNavItems: readonly StaticPageMeta[] = staticPages.filter(
  (page) => page.navLabel,
);

export const officeNavItems: readonly OfficeNavItem[] = [
  { path: '/office/floor', label: '办公室' },
  { path: '/office/chat', label: '对话' },
  { path: '/office/projects', label: '项目' },
];

export function staticPageByPath(path: string): StaticPageMeta | undefined {
  return staticPages.find((page) => page.path === path);
}

/** 按路径取静态页元信息；找不到属于构建期错误，直接抛出。 */
export function requireStaticPage(path: string): StaticPageMeta {
  const page = staticPageByPath(path);
  if (!page) throw new Error(`Missing static page metadata: ${path}`);
  return page;
}

export function canonical(path: string): string {
  if (path === '/') return `${siteUrl}/`;
  return `${siteUrl}${path}`;
}

export function pageCanonical(page: {
  readonly path: string;
  readonly canonicalPath?: string;
}): string {
  return canonical(page.canonicalPath ?? page.path);
}

export function absoluteUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}
