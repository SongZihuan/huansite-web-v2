import { join } from 'node:path';
import type { Config } from '@react-router/dev/config';
import { prerenderPaths } from './app/lib/pages.ts';
import { writeHeaders } from './scripts/build/headers.ts';
import { writeLlmsTxt } from './scripts/build/llms.ts';
import { placeNotFoundPage } from './scripts/build/not-found-page.ts';
import { writeSitemap } from './scripts/build/sitemap.ts';

export default {
  ssr: false,
  prerender: prerenderPaths(),
  async buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, 'client');
    placeNotFoundPage(client);
    writeSitemap(client);
    writeLlmsTxt(client);
    writeHeaders(client);
  },
} satisfies Config;
