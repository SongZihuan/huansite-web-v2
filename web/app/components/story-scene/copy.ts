/** 按 locale 返回 3D 体验的操作与提示文案；场景贴图仍读 text.ts。 */
import type { Locale } from '#/lib/locale.ts';
import { text } from './text.ts';
import { textEn } from './text-en.ts';

export function storySceneCopy(locale: Locale) {
  return locale === 'en' ? { ...text, ...textEn } : text;
}
