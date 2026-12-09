/**
 * 依赖输入：#config（web/config.json）。
 * 目标输出：零大数据依赖的静态页面元信息、官网与办公室导航清单、规范地址 canonical 与 OG 图片路径计算。
 * 任务边界：不导入文章正文、项目白名单或 GitHub 快照，供运行时路由与共享外壳轻量引用；
 *   带 lastmod 的完整页面清单与 sitemap 生成仍在 pages.ts。
 */
import config from '#config' with { type: 'json' };

export const siteUrl = config.site.url;

export const DEFAULT_OG_IMAGE = '/og/default.png';

export function postOgImagePath(post: { readonly slug: string }): string {
  return `/og/writing-${post.slug}.png`;
}

export type StaticPageMeta = {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** 规范地址对应的站内路径，缺省与 path 相同。重复内容的 3D 页面指向官网对应页。 */
  readonly canonicalPath?: string;
  /** 是否收入 sitemap.xml。官网页面与 /office 为 true，其余 3D 子页为 false。 */
  readonly inSitemap: boolean;
  /** 官网主导航显示文案。 */
  readonly navLabel?: string;
  /** 是否在官网主导航中作为办公室突出入口。 */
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

export const staticPages: readonly StaticPageMeta[] = [
  {
    path: '/',
    title: `${siteName} - 独立开发、开源项目与文章`,
    description: `${siteName}：负责人${person}在广州做独立开发。这里有开源项目、技术文章，还有一间可以走进去的办公室，前台小码在那里接待访客。`,
    inSitemap: true,
    navLabel: '首页',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${siteName}官网：独立开发、开源项目与文章`,
  },
  {
    path: '/about',
    title: `关于 - ${siteName}`,
    description: `「${siteName}」负责人${person}的介绍：个人经历、业务与能力、技术信仰，以及关于小码和联系方式。`,
    inSitemap: true,
    navLabel: '关于',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `关于 - ${siteName}`,
  },
  {
    path: '/projects',
    title: `项目 - ${siteName}`,
    description: `${siteName}的开源项目清单：名称、简介、分类、语言、最后提交日期和 GitHub 链接。`,
    inSitemap: true,
    navLabel: '项目',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `项目 - ${siteName}`,
  },
  {
    path: '/writing',
    title: `文章 - ${siteName}`,
    description: `${siteName}的技术与独立开发文章列表，涵盖 Agent 开发、技术栈选择、声明式编程与编程语言观察。`,
    inSitemap: true,
    navLabel: '文章',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `文章 - ${siteName}`,
  },
  {
    path: '/privacy',
    title: `隐私政策 - ${siteName}`,
    description: `${siteName}的隐私政策：说明本站使用的 Cloudflare Web Analytics 与 Google Analytics 4 访问统计、收集范围、用途、退出方式及联系邮箱。`,
    inSitemap: true,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `隐私政策 - ${siteName}`,
  },
  {
    path: '/office',
    title: `办公室 - ${siteName}`,
    description: `走进${person}的线上数字办公室：从深夜工位钻进开放式办公室，逛业务工位、找前台小码对话、翻看项目电脑。`,
    inSitemap: true,
    navLabel: '办公室',
    navAccent: true,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `办公室 - ${siteName}`,
  },
  {
    path: '/office/floor',
    title: `办公室大厅 - ${siteName}`,
    description: `${person}的开放式办公室。每项业务一位数字员工，点一下就能看业务简介和站点。`,
    canonicalPath: '/office',
    inSitemap: false,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `办公室 - ${siteName}`,
  },
  {
    path: '/office/chat',
    title: `前台小码对话 - ${siteName}`,
    description: `在办公室前台和接待员小码对话，问问${person}、业务和开源项目，或者从这里读文章。`,
    canonicalPath: '/office/chat',
    inSitemap: false,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `前台小码对话 - ${siteName}`,
  },
  {
    path: '/office/projects',
    title: `项目电脑 - ${siteName}`,
    description: `办公室前台旁的项目电脑。${person}的开源项目排在一个访达窗口里，可按标签筛选。`,
    canonicalPath: '/projects',
    inSitemap: false,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `项目 - ${siteName}`,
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
