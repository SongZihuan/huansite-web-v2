// 构建前同步独立内容仓。由 node 直接执行。未配置内容目录时以非 0 退出。
import { fileURLToPath } from 'node:url';
import { resolveContentDir, syncContent } from './content-sync.ts';

try {
  const contentDir = resolveContentDir(process.env, process.argv.slice(2));
  const result = syncContent({
    webRoot: fileURLToPath(new URL('../../web', import.meta.url)),
    contentDir,
  });
  const n = result.posts.posts.length;
  console.log(`[content] 已按内容仓写入 ${n} 篇文章`);
} catch (error) {
  const message = error instanceof Error ? error.message : '内容同步失败';
  console.error(`[content] ${message}`);
  process.exitCode = 1;
}
