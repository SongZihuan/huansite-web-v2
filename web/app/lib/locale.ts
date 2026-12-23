/**
 * 依赖输入：浏览器或路由给出的 pathname（可带 query / hash）。
 * 目标输出：Locale（zh | en）、从路径解析语言、中文路径与 /en 路径互转。
 * 任务边界：纯函数，不读内容仓、不渲染界面、不注册路由。
 *   /office 一期没有英文页：切到英文时落到 /en；/en/office 由静态 302 回 /office。
 */

export type Locale = 'zh' | 'en';

const EN_PREFIX = '/en';

export type SplitHref = {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
};

/** 拆出 pathname、query 与 hash；缺省 pathname 为 /。 */
export function splitHref(href: string): SplitHref {
  const hashIndex = href.indexOf('#');
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const searchIndex = withoutHash.indexOf('?');
  const search = searchIndex >= 0 ? withoutHash.slice(searchIndex) : '';
  const pathname =
    searchIndex >= 0 ? withoutHash.slice(0, searchIndex) : withoutHash;
  return { pathname: pathname || '/', search, hash };
}

/** 去掉尾斜杠；空路径视为 /。 */
export function normalizePathname(pathname: string): string {
  const withSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (withSlash.length > 1) return withSlash.replace(/\/+$/, '') || '/';
  return '/';
}

function pathOnly(href: string): string {
  return normalizePathname(splitHref(href).pathname);
}

/** 预渲染与 meta 用的页面路径：去掉 React Router 的 .data / _.data 与尾斜杠。 */
export function pagePathname(href: string): string {
  let path = pathOnly(href);
  if (path.endsWith('.data')) path = path.slice(0, -'.data'.length) || '/';
  if (path === '/_' || path.endsWith('/_')) path = path.slice(0, -2) || '/';
  return normalizePathname(path);
}

/** 从路径判断语言：/en 与 /en/... 为 en，其余为 zh。 */
export function localeFromPathname(href: string): Locale {
  const path = pagePathname(href);
  return path === EN_PREFIX || path.startsWith(`${EN_PREFIX}/`) ? 'en' : 'zh';
}

/** 去掉 /en 前缀后的中文站路径。 */
export function zhPathFromPathname(href: string): string {
  const path = pagePathname(href);
  if (path === EN_PREFIX) return '/';
  if (path.startsWith(`${EN_PREFIX}/`)) return path.slice(EN_PREFIX.length);
  return path;
}

function isOfficePath(path: string): boolean {
  return path === '/office' || path.startsWith('/office/');
}

/** 把路径映射到目标语言。/office 切英文时落到 /en。 */
export function localizePathname(href: string, locale: Locale): string {
  const zhPath = zhPathFromPathname(href);
  if (zhPath === '/404') return locale === 'en' ? EN_PREFIX : '/';
  if (locale === 'zh') return zhPath;
  if (isOfficePath(zhPath)) return EN_PREFIX;
  if (zhPath === '/') return EN_PREFIX;
  return `${EN_PREFIX}${zhPath}`;
}

/** 映射路径并保留原来的 query 与 hash。 */
export function localizeHref(href: string, locale: Locale): string {
  const { search, hash } = splitHref(href);
  return `${localizePathname(href, locale)}${search}${hash}`;
}

/** 切到另一种语言后的地址，保留 query 与 hash。 */
export function switchLocaleHref(href: string): string {
  const locale = localeFromPathname(href);
  return localizeHref(href, locale === 'zh' ? 'en' : 'zh');
}

/** 预渲染 html lang：英文页 en，其余 zh-CN。 */
export function htmlLang(locale: Locale): 'en' | 'zh-CN' {
  return locale === 'en' ? 'en' : 'zh-CN';
}

/**
 * 官网站内链接：中文保持原地址；英文把官网路径加上 /en。
 * /office 一期仍指向中文 3D 办公室。
 */
export function siteHref(href: string, locale: Locale): string {
  if (locale !== 'en' || !href.startsWith('/') || href.startsWith('//')) {
    return href;
  }
  const path = normalizePathname(splitHref(href).pathname);
  if (path === '/office' || path.startsWith('/office/')) return href;
  if (path === '/en' || path.startsWith('/en/')) return href;
  return localizeHref(href, 'en');
}
