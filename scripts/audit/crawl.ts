export type Classified =
  | { kind: 'skip' }
  | { kind: 'external'; href: string }
  | { kind: 'internal'; path: string };

export type CrawlResult = {
  statusByPath: Map<string, number>;
  broken: { from: string; path: string; status: number }[];
  external: string[];
};

export function anchorHrefs(html: string): string[] {
  const found: string[] = [];
  for (const match of html.matchAll(
    /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
  )) {
    found.push(match[1] ?? match[2] ?? '');
  }
  return found;
}

export function classifyHref(fromPath: string, href: string): Classified {
  const trimmed = href.trim();
  if (skipHref(trimmed)) return { kind: 'skip' };
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return { kind: 'external', href: trimmed };
  }
  return { kind: 'internal', path: internalPath(fromPath, trimmed) };
}

export async function crawlLinks(origin: string): Promise<CrawlResult> {
  const statusByPath = new Map<string, number>();
  const htmlByPath = new Map<string, string>();
  const queue = ['/'];
  const seen = new Set<string>();
  while (queue.length > 0) {
    const path = queue.shift() ?? '/';
    if (seen.has(path)) continue;
    seen.add(path);
    await readAndQueue(origin, path, statusByPath, htmlByPath, queue, seen);
  }
  return {
    statusByPath,
    broken: brokenLinks(htmlByPath, statusByPath),
    external: externalLinks(htmlByPath),
  };
}

function skipHref(href: string): boolean {
  return (
    !href ||
    href.startsWith('#') ||
    href.startsWith('mailto:') ||
    href.startsWith('javascript:')
  );
}

function internalPath(fromPath: string, href: string): string {
  const withoutHash = href.split('#')[0]?.split('?')[0] ?? '/';
  if (withoutHash.startsWith('/')) return withoutHash || '/';
  const base = fromPath.endsWith('/') ? fromPath : `${parentPath(fromPath)}/`;
  return new URL(withoutHash, `http://local${base}`).pathname || '/';
}

function parentPath(path: string): string {
  const index = path.lastIndexOf('/');
  return index <= 0 ? '' : path.slice(0, index);
}

async function readAndQueue(
  origin: string,
  path: string,
  statusByPath: Map<string, number>,
  htmlByPath: Map<string, string>,
  queue: string[],
  seen: Set<string>,
): Promise<void> {
  const response = await fetch(`${origin}${path}`);
  statusByPath.set(path, response.status);
  const type = response.headers.get('content-type') ?? '';
  if (response.status !== 200 || !type.includes('text/html')) return;
  const html = await response.text();
  htmlByPath.set(path, html);
  for (const href of anchorHrefs(html)) {
    const link = classifyHref(path, href);
    if (link.kind === 'internal' && !seen.has(link.path)) queue.push(link.path);
  }
}

function brokenLinks(
  htmlByPath: Map<string, string>,
  statusByPath: Map<string, number>,
): { from: string; path: string; status: number }[] {
  const broken: { from: string; path: string; status: number }[] = [];
  for (const [from, html] of htmlByPath) {
    for (const href of anchorHrefs(html)) {
      const link = classifyHref(from, href);
      if (link.kind !== 'internal') continue;
      const status = statusByPath.get(link.path);
      if (status !== 200)
        broken.push({ from, path: link.path, status: status ?? 0 });
    }
  }
  return broken;
}

function externalLinks(htmlByPath: Map<string, string>): string[] {
  const found = new Set<string>();
  for (const [from, html] of htmlByPath) {
    for (const href of anchorHrefs(html)) {
      const link = classifyHref(from, href);
      if (link.kind === 'external') found.add(link.href);
    }
  }
  return [...found];
}
