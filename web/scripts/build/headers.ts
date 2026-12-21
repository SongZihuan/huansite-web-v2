import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function contentHashedAsset(path: string): boolean {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  if (stem.length < 9 || stem.at(-9) !== '-') return false;
  return /^[A-Za-z0-9_-]{8}$/.test(stem.slice(-8));
}

/** 带内容哈希的构建产物目录（Vite assetsDir），对外路径为 /_h/。 */
export const HASHED_ASSETS_DIR = '_h';

export function listAssetPaths(dir: string): string[] {
  const root = join(dir, HASHED_ASSETS_DIR);
  if (!existsSync(root)) return [];
  return walk(root, `/${HASHED_ASSETS_DIR}`);
}

/** /_h 下的文件都会套用一年 immutable 缓存，任何一个不带内容哈希都中止构建。 */
export function assertHashedAssets(paths: readonly string[]): void {
  const unhashed = paths.filter((path) => !contentHashedAsset(path));
  if (unhashed.length > 0) {
    throw new Error(
      `/${HASHED_ASSETS_DIR} 下有不带内容哈希的文件，不能设置 immutable 缓存：${unhashed.join('、')}`,
    );
  }
}

function walk(abs: string, urlPath: string): string[] {
  const paths: string[] = [];
  for (const name of readdirSync(abs)) {
    const child = join(abs, name);
    const next = `${urlPath}/${name}`;
    if (statSync(child).isDirectory()) paths.push(...walk(child, next));
    else paths.push(next);
  }
  return paths.sort();
}

export function securityHeaders(): Record<string, string> {
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://static.cloudflareinsights.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.google-analytics.com https://www.googletagmanager.com",
    "connect-src 'self' https://cloudflareinsights.com https://analytics.google.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  return {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    // 单独一行，不并进 CSP。
    'Strict-Transport-Security': 'max-age=86400',
  };
}

const IMMUTABLE = 'public, max-age=31536000, immutable';

// 中文浏览器直接打开 text/plain 且未声明编码时可能按 GBK 解码。
// 这两条只加 Content-Type，/* 的安全头和 Cache-Control 照常合并进来。
const UTF8_TEXT_PATHS = ['/llms.txt', '/robots.txt'] as const;
const UTF8_TEXT = 'text/plain; charset=utf-8';

export function headersFile(): string {
  const headers = securityHeaders();
  const texts = UTF8_TEXT_PATHS.flatMap((path) => [
    '',
    path,
    `  Content-Type: ${UTF8_TEXT}`,
  ]);
  return [
    '/*',
    '  Cache-Control: no-cache',
    ...Object.entries(headers).map(([key, value]) => `  ${key}: ${value}`),
    ...texts,
    '',
    `/${HASHED_ASSETS_DIR}/*`,
    '  ! Cache-Control',
    `  Cache-Control: ${IMMUTABLE}`,
    '',
  ].join('\n');
}

export function writeHeaders(dir: string): void {
  assertHashedAssets(listAssetPaths(dir));
  writeFileSync(join(dir, '_headers'), headersFile());
}
