/** 按 locale 返回 3D 办公室 HUD 框架文案；zh 时与既有 text.ts 一致。 */
import type { Locale } from '#/lib/locale.ts';
import { text } from './text.ts';
import { textEn } from './text-en.ts';

export function storyHudCopy(locale: Locale) {
  return locale === 'en' ? textEn : text;
}
