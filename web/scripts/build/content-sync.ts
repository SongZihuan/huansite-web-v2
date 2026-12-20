/**
 * 依赖输入：可选外部内容仓目录，以及仓库内 posts/background/projects 快照。
 * 目标输出：web/data/.generated 的四份 JSON，以及 web/public/writing/<slug>/ 配图。
 * 任务边界：只做构建期同步与快照回退；不覆盖 git 跟踪快照。显式目录无效时抛错。
 */
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  type ContentPost,
  type ContentSection,
  type Profile,
  parseChatContext,
  parseProfile,
  parseProjectsYaml,
  parsePublishedPosts,
} from './content-parser.ts';

const IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export type SyncPaths = {
  readonly webRoot: string;
  readonly contentDir?: string;
};

type Block = {
  type?: string;
  text?: string;
  ordered?: boolean;
  items?: readonly string[];
};
type Section = {
  id?: string;
  heading?: string;
  blocks?: readonly Block[];
  subsections?: readonly Section[];
};

function fail(message: string): never {
  throw new Error(message);
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function readText(path: string, label: string): string {
  if (!fs.existsSync(path)) fail(`${label} 不存在`);
  return fs.readFileSync(path, 'utf8');
}
function readJson(path: string, label: string): unknown {
  try {
    return JSON.parse(readText(path, label));
  } catch (error) {
    if (error instanceof Error && error.message.endsWith('不存在')) throw error;
    fail(`${label} 无法解析`);
  }
}
function textField(data: Record<string, unknown>, key: string): string {
  const value = data[key];
  if (typeof value !== 'string' || !value) fail('快照 posts.json 缺少必要字段');
  return value;
}

export function resolveContentDir(
  env: NodeJS.Dict<string>,
  argv: readonly string[],
): string | undefined {
  const eq = argv.find((item) => item.startsWith('--content-dir='));
  const at = argv.indexOf('--content-dir');
  const fromFlag =
    eq?.slice('--content-dir='.length) ?? (at >= 0 ? argv[at + 1] : undefined);
  if ((eq || at >= 0) && !fromFlag?.trim()) fail('缺少 --content-dir 路径');
  return (fromFlag ?? env.HUANSITE_CONTENT_DIR)?.trim() || undefined;
}

function assertInside(root: string, target: string): string {
  const resolved = resolve(target);
  const rel = relative(resolve(root), resolved);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    fail('配图路径越界');
  }
  return resolved;
}

function safeImagePath(postDir: string, src: string): string {
  if (src.split(/[\\/]/).includes('..') || src.startsWith('/')) {
    fail(`配图路径越界：${src}`);
  }
  const resolved = assertInside(postDir, join(postDir, src));
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    fail(`配图不存在：${src}`);
  }
  return assertInside(fs.realpathSync(postDir), fs.realpathSync(resolved));
}

function fenceOpen(line: string): string | null {
  const match = FENCE.exec(line);
  if (!match?.[2] || (match[2][0] === '`' && (match[3] ?? '').includes('`'))) {
    return null;
  }
  return match[2];
}

function fenceClose(line: string, open: string): boolean {
  const match = FENCE.exec(line);
  return (
    !!match?.[2] &&
    match[2][0] === open[0] &&
    match[2].length >= open.length &&
    !(match[3] ?? '').trim()
  );
}

function withoutFences(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const open = fenceOpen(lines[i] ?? '');
    if (!open) continue;
    let end = i + 1;
    while (end < lines.length && !fenceClose(lines[end] ?? '', open)) end += 1;
    if (end >= lines.length) fail('文章 代码块没有结束');
    lines.splice(i, end - i + 1);
    i -= 1;
  }
  return lines.join('\n');
}

function postBody(source: string): string {
  const match = FRONTMATTER.exec(source.replace(/^\uFEFF/, ''));
  return match?.[2] ?? source;
}

function rejectEscapingImages(source: string): void {
  for (const match of withoutFences(postBody(source)).matchAll(IMAGE)) {
    const src = match[1] ?? '';
    if (src.split(/[\\/]/).includes('..')) fail(`配图路径越界：${src}`);
  }
}

function replaceDir(target: string, fill: (staging: string) => void): void {
  const staging = `${target}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(staging, { recursive: true });
  fill(staging);
  const previous = `${target}.${process.pid}.${randomBytes(6).toString('hex')}.old`;
  if (fs.existsSync(target)) fs.renameSync(target, previous);
  fs.renameSync(staging, target);
  fs.rmSync(previous, { recursive: true, force: true });
}

function lockOwnerAlive(content: string): boolean {
  const pid = Number(content.split(':')[0]);
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function staleLock(lockPath: string): string | null {
  try {
    const stat = fs.statSync(lockPath);
    if (Date.now() - stat.mtimeMs < 1000) return null;
    const content = fs.readFileSync(lockPath, 'utf8');
    return lockOwnerAlive(content) ? null : content;
  } catch {
    return null;
  }
}

function releaseLock(lockPath: string, token: string): void {
  try {
    if (fs.readFileSync(lockPath, 'utf8') === token) {
      fs.rmSync(lockPath, { force: true });
    }
  } catch {
    // 锁已被其他进程替换或删除。
  }
}

function clearStaleLock(lockPath: string): boolean {
  const stale = staleLock(lockPath);
  if (stale == null) return false;
  try {
    if (fs.readFileSync(lockPath, 'utf8') === stale) {
      fs.rmSync(lockPath, { force: true });
    }
  } catch {
    // 锁文件在核对期间消失，下一轮重新抢锁。
  }
  return true;
}

function acquireLock(lockPath: string, token: string): void {
  const started = Date.now();
  while (true) {
    try {
      fs.writeFileSync(lockPath, token, { flag: 'wx' });
      return;
    } catch {
      if (clearStaleLock(lockPath)) continue;
      if (Date.now() - started > 15000) fail('内容同步锁超时');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
    }
  }
}

function withSyncLock(webRoot: string, run: () => void): void {
  const lockPath = join(webRoot, 'data/.generated.lock');
  const token = `${process.pid}:${randomBytes(8).toString('hex')}`;
  fs.mkdirSync(join(webRoot, 'data'), { recursive: true });
  acquireLock(lockPath, token);
  try {
    run();
  } finally {
    releaseLock(lockPath, token);
  }
}

function sidecarName(name: string, prefix: string): boolean {
  if (name === '.generated.lock' || !name.startsWith(prefix)) return false;
  return name.endsWith('.tmp') || name.endsWith('.old');
}

function cleanupDir(dir: string, prefix: string): void {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (sidecarName(name, prefix)) {
      fs.rmSync(join(dir, name), { recursive: true, force: true });
    }
  }
}

function cleanupSidecars(webRoot: string): void {
  cleanupDir(join(webRoot, 'data'), '.generated.');
  cleanupDir(join(webRoot, 'public'), 'writing.');
}

function writeJson(path: string, data: unknown): void {
  const tmp = `${path}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, path);
}

function blocksToMarkdown(blocks: readonly Block[] | undefined): string {
  return (blocks ?? [])
    .map((block) =>
      block.type === 'list'
        ? (block.items ?? [])
            .map((item, i) =>
              block.ordered ? `${i + 1}. ${item}` : `- ${item}`,
            )
            .join('\n')
        : (block.text ?? ''),
    )
    .filter(Boolean)
    .join('\n\n');
}

function snapshotSection(section: Section): ContentSection {
  if (!section.id || !section.heading) fail('快照 posts.json 分节无效');
  return {
    id: section.id,
    heading: section.heading,
    markdown: blocksToMarkdown(section.blocks),
    ...(section.subsections?.length
      ? { subsections: section.subsections.map(snapshotSection) }
      : {}),
  };
}

function snapshotPost(value: unknown): ContentPost {
  if (!isRecord(value) || !Array.isArray(value.sections)) {
    fail('快照 posts.json 文章无效');
  }
  const lead = blocksToMarkdown(value.lead as Block[] | undefined);
  return {
    slug: textField(value, 'slug'),
    title: textField(value, 'title'),
    description: textField(value, 'description'),
    publishedAt: textField(value, 'publishedAt'),
    ...(typeof value.updatedAt === 'string'
      ? { updatedAt: value.updatedAt }
      : {}),
    ...(typeof value.seoTitle === 'string' ? { seoTitle: value.seoTitle } : {}),
    metaDescription: textField(value, 'metaDescription'),
    shortDescription: textField(value, 'shortDescription'),
    tags: [],
    draft: false,
    ...(lead ? { lead } : {}),
    sections: value.sections.map((item) => snapshotSection(item as Section)),
    images: [],
  };
}

function snapshotProfile(text: string): Profile {
  const sections = new Map<string, { title: string; items: string[] }>();
  let current: string | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const heading = /^##\s+([A-G])\.\s*(.*)$/.exec(line);
    if (heading?.[1]) {
      current = heading[1];
      sections.set(current, {
        title: heading[2]?.trim() || heading[1],
        items: [],
      });
    } else if (/^##\s+/.test(line)) {
      current = null;
    } else if (current && line.startsWith('- ')) {
      sections.get(current)?.items.push(line.slice(2).trim());
    }
  }
  const section = (id: string) => {
    const found = sections.get(id);
    if (!found?.items.length) fail(`快照 background.json 缺少 ## ${id}. 节`);
    return { id, title: found.title, items: found.items };
  };
  const identity = section('A');
  return {
    title: '关于小桓',
    location:
      identity.items
        .map((item) => /^在(.+?)[。.]?$/.exec(item)?.[1]?.trim())
        .find(Boolean) ?? '广州',
    identity,
    experience: section('B'),
    techFocus: section('C'),
    values: section('D'),
    methodology: section('E'),
    works: section('F'),
    elsewhere: section('G'),
  };
}

function loadContent(contentDir: string) {
  if (!fs.existsSync(contentDir) || !fs.statSync(contentDir).isDirectory()) {
    fail(`内容仓目录不存在：${contentDir}`);
  }
  const postsDir = join(contentDir, 'posts');
  if (!fs.existsSync(postsDir) || !fs.statSync(postsDir).isDirectory()) {
    fail('内容仓缺少 posts 目录');
  }
  const sources = fs
    .readdirSync(postsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const file = join(postsDir, entry.name, 'index.md');
      return fs.existsSync(file)
        ? [{ slug: entry.name, source: fs.readFileSync(file, 'utf8') }]
        : [];
    });
  for (const item of sources) rejectEscapingImages(item.source);
  const posts = parsePublishedPosts(sources);
  return {
    posts,
    bundle: {
      posts: { posts },
      profile: parseProfile(
        readText(join(contentDir, 'profile.yml'), 'profile.yml'),
      ),
      chatContext: parseChatContext(
        readText(join(contentDir, 'chat-context.md'), 'chat-context.md'),
      ),
      projects: parseProjectsYaml(
        readText(join(contentDir, 'projects.yml'), 'projects.yml'),
      ),
    },
  };
}

function loadSnapshot(webRoot: string) {
  const postsJson = readJson(
    join(webRoot, 'data/posts.json'),
    '快照 posts.json',
  );
  const background = readJson(
    join(webRoot, 'data/background.json'),
    '快照 background.json',
  );
  if (!isRecord(postsJson) || !Array.isArray(postsJson.posts)) {
    fail('快照 posts.json 无效');
  }
  if (!isRecord(background) || typeof background.text !== 'string') {
    fail('快照 background.json 无效');
  }
  if (!/^##\s+H\./m.test(background.text)) {
    fail('快照 background.json 缺少 ## H. 节');
  }
  return {
    posts: { posts: postsJson.posts.map(snapshotPost) },
    profile: snapshotProfile(background.text),
    chatContext: {
      title: '前台接待员小码的背景资料与回答约束',
      description: '对话上下文',
      body: background.text.trim(),
    },
    projects: parseProjectsYaml(
      JSON.stringify(
        readJson(join(webRoot, 'data/projects.json'), '快照 projects.json'),
      ),
    ),
  };
}

function copyImages(
  contentDir: string,
  writingDir: string,
  posts: readonly ContentPost[],
): void {
  replaceDir(writingDir, (staging) => {
    for (const post of posts) {
      const postDir = join(contentDir, 'posts', post.slug);
      for (const src of post.images) {
        const dest = join(staging, post.slug, src.replace(/^\.\//, ''));
        assertInside(join(staging, post.slug), dest);
        fs.mkdirSync(dirname(dest), { recursive: true });
        fs.copyFileSync(safeImagePath(postDir, src), dest);
      }
    }
  });
}

export function syncContent(paths: SyncPaths) {
  let bundle: ReturnType<typeof loadSnapshot> | undefined;
  withSyncLock(paths.webRoot, () => {
    cleanupSidecars(paths.webRoot);
    const writingDir = join(paths.webRoot, 'public/writing');
    if (paths.contentDir) {
      const loaded = loadContent(paths.contentDir);
      copyImages(paths.contentDir, writingDir, loaded.posts);
      bundle = loaded.bundle;
    } else {
      fs.rmSync(writingDir, { recursive: true, force: true });
      bundle = loadSnapshot(paths.webRoot);
    }
    replaceDir(join(paths.webRoot, 'data/.generated'), (staging) => {
      writeJson(join(staging, 'posts.json'), bundle?.posts);
      writeJson(join(staging, 'profile.json'), bundle?.profile);
      writeJson(join(staging, 'chat-context.json'), bundle?.chatContext);
      writeJson(join(staging, 'projects.json'), bundle?.projects);
    });
  });
  if (!bundle) fail('内容同步失败');
  return bundle;
}
