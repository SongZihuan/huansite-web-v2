import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Config } from '@react-router/dev/config';
import { prerenderPaths } from './app/lib/pages.ts';
import { writeHeaders } from './scripts/build/headers.ts';
import { externalizeInlineScripts } from './scripts/build/inline-scripts.ts';
import { placeNotFoundPage } from './scripts/build/not-found-page.ts';
import { writeRobotsTxt } from './scripts/build/robots.ts';
import { writeServiceWorker } from './scripts/build/service-worker.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/** 配置打包阶段别名可能落到 stubs，文章预渲染路径改从生成物读取。 */
function articlePrerenderPaths(): string[] {
  const generated = join(repoRoot, 'content-generated/posts.json');
  const stubs = join(repoRoot, 'content/stubs/posts.json');
  const file = existsSync(generated) ? generated : stubs;
  const data = JSON.parse(readFileSync(file, 'utf8')) as {
    posts?: readonly { slug?: string }[];
  };
  return (data.posts ?? []).flatMap((post) =>
    post.slug
      ? [
          `/writing/${post.slug}`,
          `/en/writing/${post.slug}`,
          `/office/writing/${post.slug}`,
          `/en/office/writing/${post.slug}`,
        ]
      : [],
  );
}

/** 配置加载器不走 Vite 插件，sitemap 与 llms.txt 必须在带解析钩子的子进程里按生成物重写。 */
function writeSeoFiles(client: string): void {
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      import.meta.resolve('@huansite/content/register'),
      fileURLToPath(new URL('./scripts/write-seo-files.ts', import.meta.url)),
      client,
    ],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) {
    throw new Error('写入 sitemap.xml 与 llms.txt 失败');
  }
}

export default {
  ssr: false,
  prerender: [...new Set([...prerenderPaths(), ...articlePrerenderPaths()])],
  async buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, 'client');
    placeNotFoundPage(client);
    writeSeoFiles(client);
    writeRobotsTxt(client);
    // 404 已归位后再扫描。外置脚本落在 /_h，writeHeaders 才能给它们一年缓存。
    externalizeInlineScripts(client);
    writeServiceWorker(client);
    writeHeaders(client);
  },
} satisfies Config;
