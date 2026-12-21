/**
 * 依赖输入：`web/public/sw.js` 源文件，以及 client 构建目录里 `/_h/` 的哈希文件列表。
 * 目标输出：把带构建版本的 `/sw.js` 写到站点根目录，替换 `__SW_VERSION__`。
 * 任务边界：不把 Service Worker 放进 `/_h/`，不改缓存策略正文。
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listAssetPaths } from './headers.ts';

export const SERVICE_WORKER_VERSION_TOKEN = '__SW_VERSION__';

const publicServiceWorker = fileURLToPath(
  new URL('../../public/sw.js', import.meta.url),
);

export function serviceWorkerVersion(
  source: string,
  assetPaths: readonly string[],
): string {
  return createHash('sha256')
    .update(source)
    .update(assetPaths.join('\n'))
    .digest('base64url')
    .slice(0, 12);
}

export function writeServiceWorker(dir: string): void {
  const source = readFileSync(publicServiceWorker, 'utf8');
  if (!source.includes(SERVICE_WORKER_VERSION_TOKEN)) {
    throw new Error('sw.js 缺少版本占位符 __SW_VERSION__');
  }
  const version = serviceWorkerVersion(source, listAssetPaths(dir));
  writeFileSync(
    join(dir, 'sw.js'),
    source.replaceAll(SERVICE_WORKER_VERSION_TOKEN, version),
  );
}
