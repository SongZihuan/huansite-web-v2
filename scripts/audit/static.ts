import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

export type StaticFile =
  | { kind: 'file'; file: string }
  | { kind: 'redirect'; location: string }
  | { kind: 'missing' };

export function resolveStatic(root: string, url: string): StaticFile {
  const pathname = pathnameOf(url);
  if (pathname === undefined) return { kind: 'missing' };
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return { kind: 'redirect', location: pathname.slice(0, -1) };
  }
  const parts = pathname.split('/').filter((part) => part.length > 0);
  if (parts.some((part) => part === '.' || part === '..')) {
    return { kind: 'missing' };
  }
  return fileAt(root, parts);
}

export function startStaticServer(root: string): Promise<{
  url: string;
  close: () => Promise<void>;
}> {
  const server = createServer((req, res) => {
    write(root, req.url ?? '/', res);
  });
  return new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('静态服务没有端口'));
        return;
      }
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () => closeServer(server),
      });
    });
  });
}

function pathnameOf(url: string): string | undefined {
  try {
    return decodeURIComponent(new URL(url, 'http://local').pathname);
  } catch {
    return undefined;
  }
}

function fileAt(root: string, parts: string[]): StaticFile {
  const asFile = join(root, ...parts);
  if (isFile(asFile)) return { kind: 'file', file: asFile };
  const asIndex = join(asFile, 'index.html');
  if (isFile(asIndex)) return { kind: 'file', file: asIndex };
  return { kind: 'missing' };
}

function write(
  root: string,
  url: string,
  res: import('node:http').ServerResponse,
): void {
  const located = resolveStatic(root, url);
  if (located.kind === 'redirect') {
    res.writeHead(307, { location: located.location });
    res.end();
    return;
  }
  if (located.kind === 'missing') {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(notFoundBody(root));
    return;
  }
  const type = types[extname(located.file)] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  createReadStream(located.file).pipe(res);
}

function notFoundBody(root: string): string {
  const file = join(root, '404.html');
  if (!isFile(file)) return '<!doctype html><title>404</title>';
  return readFileSync(file, 'utf8');
}

function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

function closeServer(server: import('node:http').Server): Promise<void> {
  return new Promise((done, fail) => {
    server.close((error) => (error ? fail(error) : done()));
  });
}
