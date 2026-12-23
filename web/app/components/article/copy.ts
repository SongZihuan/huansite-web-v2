/** 按 locale 返回文章提示横幅文案。 */
import type { Locale } from '#/lib/locale.ts';
import { text } from './text.ts';
import { textEn } from './text-en.ts';

const textZh = {
  ...text,
  tipsLabel: '提示',
  aiTranslated: '',
  aiTranslatedLink: '阅读中文原文',
  untranslated: '',
  untranslatedLink: '打开中文文章',
} as const;

export function articleCopy(locale: Locale) {
  return locale === 'en' ? textEn : textZh;
}
