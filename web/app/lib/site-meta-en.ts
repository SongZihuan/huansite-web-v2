/**
 * 依赖输入：locale-data.ts 的英文站点身份（缺英文内容时回退中文身份）、site-meta.ts 的 OG 图类型。
 * 目标输出：英文官网静态页的 title、长短描述与英文书桌 OG 图路径和替代文本。
 * 任务边界：只提供英文静态页元信息，不生成 sitemap、不渲染界面。办公室没有英文页。
 */
import { identityFor } from './locale-data.ts';
import type { OgImage, StaticPageMeta } from './site-meta.ts';

const identity = identityFor('en');

/** 英文页书桌图：/en 常规官网页与英文文章页。 */
export const ENGLISH_OG_IMAGE: OgImage = {
  path: '/og/default-en.png',
  alt: `Night desk and monitor of ${identity.name}`,
};

const pages: readonly StaticPageMeta[] = [
  {
    path: '/en',
    title: `${identity.name} - Independent developer ${identity.legalName}`,
    description: `${identity.person} is an independent developer. This site lists open-source projects and writing, plus an online office where you can chat with ${identity.receptionist}.`,
    shortDescription: `Open-source projects and writing by ${identity.person}, plus an online office.`,
    inSitemap: true,
    ogType: 'website',
    ogImage: ENGLISH_OG_IMAGE,
  },
  {
    path: '/en/about',
    title: `About ${identity.person} - ${identity.name}`,
    description: `Meet ${identity.person}: background, products and skills, engineering philosophy, how ${identity.receptionist} joined the front desk, and how to get in touch.`,
    shortDescription: `Meet ${identity.person}, including background, products, and engineering philosophy.`,
    inSitemap: true,
    ogType: 'website',
    ogImage: ENGLISH_OG_IMAGE,
  },
  {
    path: '/en/businesses',
    title: `Products and online services - ${identity.name}`,
    description: `Live products from ${identity.person} are listed here with status, a short summary, and a visit link. You can browse by tag and open each site.`,
    shortDescription: `Live products from ${identity.person}, browsable by tag.`,
    inSitemap: true,
    ogType: 'website',
    ogImage: ENGLISH_OG_IMAGE,
  },
  {
    path: '/en/projects',
    title: `Open-source projects - ${identity.name}`,
    description: `Public open-source projects from ${identity.person}, from Go backends and front-end pages to small tools, each with a short summary and a GitHub link.`,
    shortDescription: `Public open-source projects from ${identity.person}, each with a short summary.`,
    inSitemap: true,
    ogType: 'website',
    ogImage: ENGLISH_OG_IMAGE,
  },
  {
    path: '/en/writing',
    title: `Technical writing - ${identity.name}`,
    description: `Technical articles by ${identity.person} on writing code with agents, everyday tools, declarative programming, and notes on several languages.`,
    shortDescription: `Technical articles by ${identity.person} on agents, tools, and languages.`,
    inSitemap: true,
    ogType: 'website',
    ogImage: ENGLISH_OG_IMAGE,
  },
  {
    path: '/en/privacy',
    title: `Privacy policy - ${identity.name}`,
    description: `This privacy policy explains which analytics tools ${identity.name} uses, what data they collect, why, how to opt out, and the email for questions.`,
    shortDescription: `Privacy policy for ${identity.name}, covering analytics data and opt-out.`,
    inSitemap: true,
    ogType: 'website',
    ogImage: ENGLISH_OG_IMAGE,
  },
];

const byPath = new Map(pages.map((page) => [page.path, page]));

/** 英文静态页清单，路径已带 /en。 */
export const englishStaticPages: readonly StaticPageMeta[] = pages;

/** 按英文路径取静态页元信息；找不到属于构建期错误。 */
export function requireEnglishStaticPage(path: string): StaticPageMeta {
  const page = byPath.get(path);
  if (!page) throw new Error(`Missing English static page metadata: ${path}`);
  return page;
}
