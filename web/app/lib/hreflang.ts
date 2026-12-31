/**
 * 依赖输入：locale.ts 的路径语言判断与中英路径互转、site-meta.ts 的规范地址。
 * 目标输出：双语页的 hreflang 链接（zh-CN、en、x-default）以及文章是否输出英文对照。
 * 任务边界：纯函数。404 不输出 hreflang；缺英文稿的文章不输出 en。
 */
import {
  localeFromPathname,
  localizePathname,
  pagePathname,
  zhPathFromPathname,
} from './locale.ts';
import { canonical } from './site-meta.ts';

const BILINGUAL_STATIC = new Set([
  '/',
  '/about',
  '/businesses',
  '/projects',
  '/writing',
  '/privacy',
  '/office',
  '/office/floor',
  '/office/chat',
  '/office/projects',
]);

export type HreflangLink = {
  readonly hrefLang: 'zh-CN' | 'en' | 'x-default';
  readonly href: string;
};

/** 官网常规路由始终有英文对照；文章仅在有英文稿时对照。 */
export function hasEnglishAlternate(
  path: string,
  englishAvailable?: boolean,
): boolean {
  const zhPath = zhPathFromPathname(pagePathname(path));
  if (BILINGUAL_STATIC.has(zhPath)) return true;
  if (zhPath.startsWith('/writing/')) return englishAvailable === true;
  if (zhPath.startsWith('/office/writing/')) return englishAvailable === true;
  return false;
}

/** 缺英文稿的英文文章页：canonical 指向中文原文，并 noindex, follow。 */
export function isUntranslatedEnglishArticle(
  path: string,
  englishAvailable?: boolean,
): boolean {
  const pagePath = pagePathname(path);
  return (
    localeFromPathname(pagePath) === 'en' &&
    zhPathFromPathname(pagePath).startsWith('/writing/') &&
    englishAvailable !== true
  );
}

/** 双向 hreflang；无英文对照时只保留 zh-CN 与指向中文页的 x-default。 */
export function hreflangLinks(
  path: string,
  englishAvailable?: boolean,
): readonly HreflangLink[] {
  const pagePath = pagePathname(path);
  const zhPath = zhPathFromPathname(pagePath);
  if (zhPath === '/404') return [];
  const zhHref = canonical(zhPath);
  const links: HreflangLink[] = [
    { hrefLang: 'zh-CN', href: zhHref },
    { hrefLang: 'x-default', href: zhHref },
  ];
  if (!hasEnglishAlternate(pagePath, englishAvailable)) return links;
  return [
    { hrefLang: 'zh-CN', href: zhHref },
    { hrefLang: 'en', href: canonical(localizePathname(zhPath, 'en')) },
    { hrefLang: 'x-default', href: zhHref },
  ];
}
