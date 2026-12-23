/** 按 locale 返回官网壳层文案；zh 时与既有 text.ts 一致，并补上语言切换标签。英文品牌名、版权名与导航显示名也在这里。 */
import type { Locale } from '#/lib/locale.ts';
import { text } from './text.ts';
import { textEn } from './text-en.ts';

const textZh = {
  ...text,
  langZh: '中文',
  langEn: 'EN',
  languageNav: '语言',
  switchToEn: '切换到英文',
  switchToZh: '切换到中文',
} as const;

export const brandCopyEn = {
  siteName: 'CodeHuan',
  copyrightName: 'Zihuan Song',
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

export function siteUiCopy(locale: Locale) {
  return locale === 'en' ? textEn : textZh;
}

export function navLabelFor(
  locale: Locale,
  path: string,
  zhLabel: string,
): string {
  if (locale !== 'en') return zhLabel;
  return navLabelEn[path as keyof typeof navLabelEn] ?? zhLabel;
}
