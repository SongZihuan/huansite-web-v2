import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith('.html') ? [path] : [];
  });
}

function isNonExecutableDataScript(attrs: string): boolean {
  return /\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json')/i.test(
    attrs,
  );
}

export function inlineScriptHashes(dir: string): string[] {
  const hashes = new Set<string>();
  for (const file of htmlFiles(dir)) {
    const html = readFileSync(file, 'utf8');
    for (const match of html.matchAll(
      /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    )) {
      const attrs = match[1] ?? '';
      const body = match[2] ?? '';
      if (/\bsrc=/i.test(attrs) || !body || isNonExecutableDataScript(attrs)) {
        continue;
      }
      hashes.add(
        `sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}`,
      );
    }
  }
  return [...hashes].sort();
}
