/** 按 locale 返回官网页面文案；zh 时返回既有 siteText，中文页默认行为不变。 */
import type { Locale } from '#/lib/locale.ts';
import { siteText } from './site-text.ts';
import { siteTextEn } from './site-text-en.ts';

export function siteTextFor(locale: Locale) {
  return locale === 'en' ? siteTextEn : siteText;
}
