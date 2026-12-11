import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function contentHashedAsset(path: string): boolean {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  if (stem.length < 9 || stem.at(-9) !== '-') return false;
  return /^[A-Za-z0-9_-]{8}$/.test(stem.slice(-8));
}

export function listAssetPaths(dir: string): string[] {
  const root = join(dir, 'assets');
  if (!existsSync(root)) return [];
  return walk(root, '/assets');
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

export function headersFile(options?: {
  assetPaths?: readonly string[];
}): string {
  const headers = securityHeaders();
  const assets = [...(options?.assetPaths ?? [])]
    .filter(contentHashedAsset)
    .sort()
    .flatMap((path) => [
      '',
      path,
      '  ! Cache-Control',
      `  Cache-Control: ${IMMUTABLE}`,
    ]);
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
    ...assets,
    '',
  ].join('\n');
}

export function writeHeaders(dir: string): void {
  writeFileSync(
    join(dir, '_headers'),
    headersFile({ assetPaths: listAssetPaths(dir) }),
  );
}
