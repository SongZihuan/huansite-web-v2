/** 办公室静态页 meta：按当前路径取中文或英文清单，WebPage JSON-LD 跟随语言。 */
import { localeFromPathname, zhPathFromPathname } from '#/lib/locale.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import { webPageStructuredData } from '#/lib/structured-data.ts';

export function officeStaticMeta(pathname: string, structured = false) {
  const zhPath = zhPathFromPathname(pathname);
  const locale = localeFromPathname(pathname);
  return staticPageMeta(pathname, {
    structuredData: structured
      ? webPageStructuredData(zhPath, locale)
      : undefined,
  });
}
