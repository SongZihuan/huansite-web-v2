/**
 * 依赖输入：client 构建目录里的预渲染 HTML（含归位后的 404.html）。
 * 目标输出：可执行内联脚本外置为 /assets/inline-<8 位内容哈希>.js。相同正文只写一份。
 *   HTML 中的对应标签改为 script src，原有属性保留；type=module 去掉 async。
 * 任务边界：不改脚本正文，不给经典脚本加 async 或 defer，不计算 CSP 哈希。
 *   application/ld+json、importmap 等非 JavaScript 数据块保持内联。
 *   文件名末尾是连字符加 8 位哈希，从而落入现有 /assets 一年 immutable 规则。
 */
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

const JAVASCRIPT_TYPES = new Set([
  'application/ecmascript',
  'application/javascript',
  'application/x-ecmascript',
  'application/x-javascript',
  'module',
  'text/ecmascript',
  'text/javascript',
  'text/javascript1.0',
  'text/javascript1.1',
  'text/javascript1.2',
  'text/javascript1.3',
  'text/javascript1.4',
  'text/javascript1.5',
  'text/jscript',
  'text/livescript',
  'text/x-ecmascript',
  'text/x-javascript',
]);

export type ExternalScript = {
  readonly path: string;
  readonly bytes: number;
};

type ScriptStore = {
  byBody: Map<string, string>;
  byPath: Map<string, string>;
};

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith('.html') ? [path] : [];
  });
}

function scriptType(attrs: string): string | null {
  const match = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(
    attrs,
  );
  if (!match) return null;
  return (match[1] ?? match[2] ?? match[3] ?? '').trim().toLowerCase();
}

function executableInline(attrs: string, body: string): boolean {
  if (!body || /\bsrc\s*=/i.test(attrs)) return false;
  const type = scriptType(attrs);
  if (type === null || type === '') return true;
  const mime = type.split(';', 1)[0]?.trim() ?? '';
  return JAVASCRIPT_TYPES.has(mime);
}

function contentHash(body: string): string {
  return createHash('sha256')
    .update(body, 'utf8')
    .digest('base64url')
    .slice(0, 8);
}

function scriptUrl(dir: string, body: string, store: ScriptStore): string {
  const cached = store.byBody.get(body);
  if (cached) return cached;
  const name = `inline-${contentHash(body)}.js`;
  const path = `/assets/${name}`;
  const previous = store.byPath.get(path);
  if (previous !== undefined && previous !== body) {
    throw new Error(`内联脚本内容哈希冲突：${name}`);
  }
  const file = join(dir, 'assets', name);
  mkdirSync(join(dir, 'assets'), { recursive: true });
  if (existsSync(file) && readFileSync(file, 'utf8') !== body) {
    throw new Error(`内联脚本内容哈希冲突：${name}`);
  }
  writeFileSync(file, body);
  store.byBody.set(body, path);
  store.byPath.set(path, body);
  return path;
}

function externalizedAttributes(attrs: string): string {
  // React 19 会跳过带 src 且 async 的脚本，把它当成已经提升的外部脚本。
  // 这段模块脚本后面紧跟着 <!--$-->，跳过后水合对不上。
  // 去掉 async 后按模块脚本的默认 defer 执行：前面的经典阻塞脚本先跑完。
  if (scriptType(attrs) !== 'module') return attrs;
  return attrs.replace(
    /\sasync(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/gi,
    '',
  );
}

function replaceScript(
  dir: string,
  full: string,
  attrs: string,
  body: string,
  store: ScriptStore,
): string {
  if (!executableInline(attrs, body)) return full;
  const src = scriptUrl(dir, body, store);
  return `<script${externalizedAttributes(attrs)} src="${src}"></script>`;
}

export function externalizeInlineScripts(dir: string): ExternalScript[] {
  const store: ScriptStore = { byBody: new Map(), byPath: new Map() };
  for (const file of htmlFiles(dir)) {
    const html = readFileSync(file, 'utf8');
    const next = html.replace(SCRIPT_RE, (full, attrs: string, body: string) =>
      replaceScript(dir, full, attrs, body, store),
    );
    if (next !== html) writeFileSync(file, next);
  }
  return [...store.byBody.entries()]
    .map(([body, path]) => ({
      path,
      bytes: Buffer.byteLength(body),
    }))
    .sort((left, right) => left.path.localeCompare(right.path));
}
