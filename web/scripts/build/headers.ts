import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inlineScriptHashes } from './inline-scripts.ts';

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

export function securityHeaders(
  scriptHashes: string[] = [],
): Record<string, string> {
  const scripts = [
    "script-src 'self'",
    ...scriptHashes.map((hash) => `'${hash}'`),
  ];
  const csp = [
    "default-src 'self'",
    scripts.join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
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
    // 单独一行。CSP 行已接近 Cloudflare _headers 单行 2000 字符上限。
    'Strict-Transport-Security': 'max-age=86400',
  };
}

const IMMUTABLE = 'public, max-age=31536000, immutable';

export function headersFile(options?: {
  scriptHashes?: string[];
  assetPaths?: readonly string[];
}): string {
  const headers = securityHeaders(options?.scriptHashes ?? []);
  const assets = [...(options?.assetPaths ?? [])]
    .filter(contentHashedAsset)
    .sort()
    .flatMap((path) => [
      '',
      path,
      '  ! Cache-Control',
      `  Cache-Control: ${IMMUTABLE}`,
    ]);
  return [
    '/*',
    '  Cache-Control: no-cache',
    ...Object.entries(headers).map(([key, value]) => `  ${key}: ${value}`),
    ...assets,
    '',
  ].join('\n');
}

export function writeHeaders(dir: string): string[] {
  const scriptHashes = inlineScriptHashes(dir);
  writeFileSync(
    join(dir, '_headers'),
    headersFile({ scriptHashes, assetPaths: listAssetPaths(dir) }),
  );
  return scriptHashes;
}
