import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { siteNoindex, siteUrl } from '../../app/lib/site-url.ts';

/**
 * robots.txt 正文。默认允许抓取并指向 sitemap；SITE_NOINDEX 构建（预览站）禁止抓取全部路径，
 * 不再给出 sitemap。
 */
export function robotsTxt(baseUrl: string, noindex: boolean): string {
  if (noindex) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

export function writeRobotsTxt(dir: string): void {
  writeFileSync(join(dir, 'robots.txt'), robotsTxt(siteUrl, siteNoindex));
}
