import { existsSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export function placeNotFoundPage(dir: string): void {
  const prerendered = join(dir, '404', 'index.html');
  if (!existsSync(prerendered)) {
    throw new Error('前端构建缺少预渲染产物 404/index.html');
  }
  renameSync(prerendered, join(dir, '404.html'));
  rmSync(join(dir, '404'), { recursive: true, force: true });
  rmSync(join(dir, '__spa-fallback.html'), { force: true });
}
