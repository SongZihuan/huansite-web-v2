/** 按 locale 返回官网页面文案；zh 时返回既有 siteText，中文页默认行为不变。英文文章分类显示名也在这里。 */
import type { Locale } from '#/lib/locale.ts';
import { siteText } from './site-text.ts';
import { siteTextEn } from './site-text-en.ts';

export const categoryLabelEn = {
  编程与开发: 'Software Development',
  网络与运维: 'Networking & DevOps',
  计算机基础与科普: 'CS Fundamentals & Explainers',
  未分类: 'Uncategorized',
} as const;

export function siteTextFor(locale: Locale) {
  return locale === 'en' ? siteTextEn : siteText;
}

export function categoryLabelFor(locale: Locale, category: string): string {
  if (locale !== 'en') return category;
  return categoryLabelEn[category as keyof typeof categoryLabelEn] ?? category;
}
