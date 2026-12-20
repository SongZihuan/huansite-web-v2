// 构建结束时写入 sitemap.xml 与 llms.txt。由 node 直接执行，需带内容别名解析钩子。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeLlmsTxt } from './build/llms.ts';
import { writeSitemap } from './build/sitemap.ts';

const dir = process.argv[2];
const generatedPosts = fileURLToPath(
  new URL('../../content-generated/posts.json', import.meta.url),
);
if (!dir) {
  console.error('[seo] 缺少输出目录');
  process.exitCode = 1;
} else if (!existsSync(generatedPosts)) {
  console.error('[seo] 缺少 content-generated，请先同步内容');
  process.exitCode = 1;
} else {
  writeSitemap(dir);
  writeLlmsTxt(dir);
}
