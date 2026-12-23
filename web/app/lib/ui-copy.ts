/**
 * 依赖输入：Locale。
 * 目标输出：英文品牌专有名词、导航、价值观、文章分类与业务常用词；按 locale 选择导航与分类显示名。
 * 任务边界：只放词典与选择函数，不引用 components/ 或 routes/，不渲染界面。
 */
import type { Locale } from './locale.ts';

export const brandCopyEn = {
  legalName: 'Zihuan Song',
  nickname: 'Huan',
  siteName: 'CodeHuan',
  siteNameLong: 'Code by Huan',
  digitalSpace: 'Digital Space',
  receptionist: 'Koda',
  receptionistRole: 'Receptionist',
  role: 'Indie Developer & Open-Source Engineer',
  location: 'Guangzhou, China',
  locationShort: 'Guangzhou',
  copyright: '© Zihuan Song',
} as const;

export const navLabelEn = {
  '/': 'Home',
  '/about': 'About',
  '/businesses': 'Products',
  '/projects': 'Projects',
  '/writing': 'Writing',
  '/office': 'Office',
  '/privacy': 'Privacy Policy',
} as const;

export const valueTitleEn = {
  优雅胜于优化: 'Elegance over optimization',
  不完美的代码也值得分享: 'Imperfect code is still worth sharing',
  允许带着不完善先上线: "Ship before it's perfect",
  先弄懂再评价: 'Understand before you judge',
} as const;

export const categoryLabelEn = {
  编程与开发: 'Software Development',
  网络与运维: 'Networking & DevOps',
  计算机基础与科普: 'CS Fundamentals & Explainers',
  未分类: 'Uncategorized',
} as const;

export const catalogCopyEn = {
  huanTools: 'Huan Tools',
  appWebsiteGenerator: 'App Website Generator',
  investmentPathSimulator: 'Investment Path Simulator',
  freeTools: 'Free Tools',
  onlineTools: 'Online Tools',
  live: 'Live',
  chuangxinyi: 'Chuangxinyi',
  catShop: 'Cat Shop',
} as const;

export function navLabelFor(
  locale: Locale,
  path: string,
  zhLabel: string,
): string {
  if (locale !== 'en') return zhLabel;
  return navLabelEn[path as keyof typeof navLabelEn] ?? zhLabel;
}

export function categoryLabelFor(locale: Locale, category: string): string {
  if (locale !== 'en') return category;
  return categoryLabelEn[category as keyof typeof categoryLabelEn] ?? category;
}
