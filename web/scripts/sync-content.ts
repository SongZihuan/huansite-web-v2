// 构建前同步独立内容仓或回退仓库内快照。由 node 直接执行。
import { fileURLToPath } from 'node:url';
import { resolveContentDir, syncContent } from './build/content-sync.ts';

try {
  const contentDir = resolveContentDir(process.env, process.argv.slice(2));
  const result = syncContent({
    webRoot: fileURLToPath(new URL('..', import.meta.url)),
    contentDir,
  });
  const n = result.posts.posts.length;
  console.log(
    `[content] 已按${contentDir ? '内容仓' : '快照'}写入 ${n} 篇文章`,
  );
} catch (error) {
  const message = error instanceof Error ? error.message : '内容同步失败';
  console.error(`[content] ${message}`);
  process.exitCode = 1;
}
