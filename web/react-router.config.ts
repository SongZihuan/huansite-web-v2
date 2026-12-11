import { join } from 'node:path';
import type { Config } from '@react-router/dev/config';
import { prerenderPaths } from './app/lib/pages.ts';
import { writeHeaders } from './scripts/build/headers.ts';
import { externalizeInlineScripts } from './scripts/build/inline-scripts.ts';
import { writeLlmsTxt } from './scripts/build/llms.ts';
import { placeNotFoundPage } from './scripts/build/not-found-page.ts';
import { writeRobotsTxt } from './scripts/build/robots.ts';
import { writeSitemap } from './scripts/build/sitemap.ts';

export default {
  ssr: false,
  prerender: prerenderPaths(),
  async buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, 'client');
    placeNotFoundPage(client);
    writeSitemap(client);
    writeLlmsTxt(client);
    writeRobotsTxt(client);
    // 404 已归位后再扫描。外置脚本落在 /assets，writeHeaders 才能给它们一年缓存。
    externalizeInlineScripts(client);
    writeHeaders(client);
  },
} satisfies Config;
