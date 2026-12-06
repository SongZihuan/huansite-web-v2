import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sitemapXml } from '../../app/lib/pages.ts';

export function writeSitemap(dir: string): void {
  writeFileSync(join(dir, 'sitemap.xml'), sitemapXml());
}
