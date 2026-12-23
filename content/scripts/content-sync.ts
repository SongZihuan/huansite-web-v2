/**
 * 依赖输入：HUANSITE_CONTENT_DIR 或 --content-dir 指向的内容仓目录。
 * 目标输出：仓库根级 content-generated 的中文内容 JSON 与 en.json，以及
 *   web/public/writing/<slug>/ 配图。
 * 任务边界：只做构建期同步；中文必填文件缺失时抛错。可选 en/*.yml 与
 *   posts/<slug>/index.en.md 缺失时不报错，写入未配置或缺失英文版状态。
 */
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type BusinessCatalog,
  type Codehuan,
  type ContentPost,
  type ContentProjects,
  type Profile,
  parseBusiness,
  parseChatContext,
  parseChatPersona,
  parseCodehuan,
  parsePost,
  parseProfile,
  parseProjectsYaml,
  parsePublishedPosts,
  parseWebsite,
  type WebsiteCatalog,
} from './content-parser.ts';

const IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const CONTENT_HINT =
  '请设置 HUANSITE_CONTENT_DIR，指向 SongZihuan/huansite-content 或仓库内的 tests/fixtures/sample-content。';
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** 同步阶段的 GitHub 空状态。构建前由 fetch-data.ts 覆盖为抓取结果或缓存。 */
const emptyGithub = {
  version: 1,
  generatedAt: null,
  contributions: null,
  repos: {},
} as const;

export type SyncPaths = {
  readonly webRoot: string;
  readonly contentDir: string;
  readonly generatedDir?: string;
};

function generatedDirOf(paths: SyncPaths): string {
  return paths.generatedDir ?? join(REPO_ROOT, 'content-generated');
}

function fail(message: string): never {
  throw new Error(message);
}

function readText(path: string, label: string): string {
  if (!fs.existsSync(path)) fail(`${label} 不存在`);
  return fs.readFileSync(path, 'utf8');
}

function readOptionalText(path: string): string | undefined {
  return fs.existsSync(path) ? fs.readFileSync(path, 'utf8') : undefined;
}

function parseOptional<T>(
  contentDir: string,
  relativePath: string,
  parse: (source: string) => T,
): T | null {
  const source = readOptionalText(join(contentDir, relativePath));
  return source == null ? null : parse(source);
}

export type EnglishBundle = {
  readonly profile: Profile | null;
  readonly codehuan: Codehuan | null;
  readonly business: BusinessCatalog | null;
  readonly website: WebsiteCatalog | null;
  readonly projects: ContentProjects | null;
  readonly posts: readonly ContentPost[];
  readonly missingPosts: readonly string[];
};

function loadEnglishPost(
  contentDir: string,
  slug: string,
): ContentPost | undefined {
  const source = readOptionalText(
    join(contentDir, 'posts', slug, 'index.en.md'),
  );
  if (source == null) return undefined;
  rejectEscapingImages(source);
  const post = parsePost(source, slug);
  return post.draft ? undefined : post;
}

function loadEnglish(
  contentDir: string,
  posts: readonly ContentPost[],
): EnglishBundle {
  const englishPosts: ContentPost[] = [];
  const missingPosts: string[] = [];
  for (const post of posts) {
    const english = loadEnglishPost(contentDir, post.slug);
    if (english) englishPosts.push(english);
    else missingPosts.push(post.slug);
  }
  return {
    profile: parseOptional(contentDir, 'en/profile.yml', parseProfile),
    codehuan: parseOptional(contentDir, 'en/codehuan.yml', parseCodehuan),
    business: parseOptional(contentDir, 'en/business.yml', (source) =>
      parseBusiness(source, 'en/business.yml'),
    ),
    website: parseOptional(contentDir, 'en/website.yml', (source) =>
      parseWebsite(source, 'en/website.yml'),
    ),
    projects: parseOptional(contentDir, 'en/projects.yml', parseProjectsYaml),
    posts: englishPosts,
    missingPosts,
  };
}

function postsForImages(
  posts: readonly ContentPost[],
  english: readonly ContentPost[],
): ContentPost[] {
  return posts.map((post) => {
    const extra = english.find((item) => item.slug === post.slug)?.images ?? [];
    const images = [...post.images];
    for (const src of extra) {
      if (!images.includes(src)) images.push(src);
    }
    return { ...post, images };
  });
}

export function resolveContentDir(
  env: NodeJS.Dict<string>,
  argv: readonly string[],
): string {
  const eq = argv.find((item) => item.startsWith('--content-dir='));
  const at = argv.indexOf('--content-dir');
  const fromFlag =
    eq?.slice('--content-dir='.length) ?? (at >= 0 ? argv[at + 1] : undefined);
  if ((eq || at >= 0) && !fromFlag?.trim()) fail('缺少 --content-dir 路径');
  const value = (fromFlag ?? env.HUANSITE_CONTENT_DIR)?.trim();
  if (!value) fail(`未设置 HUANSITE_CONTENT_DIR。${CONTENT_HINT}`);
  return isAbsolute(value) ? value : resolve(REPO_ROOT, value);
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

function withSyncLock(generatedDir: string, run: () => void): void {
  const lockPath = `${generatedDir}.lock`;
  const token = `${process.pid}:${randomBytes(8).toString('hex')}`;
  fs.mkdirSync(dirname(generatedDir), { recursive: true });
  acquireLock(lockPath, token);
  try {
    run();
  } finally {
    releaseLock(lockPath, token);
  }
}

function sidecarName(name: string, prefix: string): boolean {
  if (name === 'content-generated.lock' || !name.startsWith(prefix)) {
    return false;
  }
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

function cleanupSidecars(webRoot: string, generatedDir: string): void {
  cleanupDir(dirname(generatedDir), 'content-generated.');
  cleanupDir(join(webRoot, 'public'), 'writing.');
}

function writeJson(path: string, data: unknown): void {
  const tmp = `${path}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, path);
}

function loadContent(contentDir: string) {
  if (!fs.existsSync(contentDir) || !fs.statSync(contentDir).isDirectory()) {
    fail(`内容仓目录不存在：${contentDir}。${CONTENT_HINT}`);
  }
  const postsDir = join(contentDir, 'posts');
  if (!fs.existsSync(postsDir) || !fs.statSync(postsDir).isDirectory()) {
    fail(`内容仓缺少 posts 目录。${CONTENT_HINT}`);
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
  const english = loadEnglish(contentDir, posts);
  const published = posts.map((post) => ({
    ...post,
    enAvailable: !english.missingPosts.includes(post.slug),
  }));
  return {
    posts: postsForImages(published, english.posts),
    bundle: {
      posts: { posts: published },
      profile: parseProfile(
        readText(join(contentDir, 'profile.yml'), 'profile.yml'),
      ),
      codehuan: parseCodehuan(
        readText(join(contentDir, 'codehuan.yml'), 'codehuan.yml'),
      ),
      business: parseBusiness(
        readText(join(contentDir, 'business.yml'), 'business.yml'),
      ),
      website: parseWebsite(
        readText(join(contentDir, 'website.yml'), 'website.yml'),
      ),
      chatContext: parseChatContext(
        readText(join(contentDir, 'chat/context.md'), 'chat/context.md'),
      ),
      chatPersona: parseChatPersona(
        readText(join(contentDir, 'chat/persona.yml'), 'chat/persona.yml'),
      ),
      projects: parseProjectsYaml(
        readText(join(contentDir, 'projects.yml'), 'projects.yml'),
      ),
      github: emptyGithub,
      en: english,
    },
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
  let bundle: ReturnType<typeof loadContent>['bundle'] | undefined;
  const generatedDir = generatedDirOf(paths);
  withSyncLock(generatedDir, () => {
    cleanupSidecars(paths.webRoot, generatedDir);
    const writingDir = join(paths.webRoot, 'public/writing');
    const loaded = loadContent(paths.contentDir);
    copyImages(paths.contentDir, writingDir, loaded.posts);
    bundle = loaded.bundle;
    replaceDir(generatedDir, (staging) => {
      writeJson(join(staging, 'posts.json'), bundle?.posts);
      writeJson(join(staging, 'profile.json'), bundle?.profile);
      writeJson(join(staging, 'codehuan.json'), bundle?.codehuan);
      writeJson(join(staging, 'business.json'), bundle?.business);
      writeJson(join(staging, 'website.json'), bundle?.website);
      writeJson(join(staging, 'chat-context.json'), bundle?.chatContext);
      writeJson(join(staging, 'chat-persona.json'), bundle?.chatPersona);
      writeJson(join(staging, 'projects.json'), bundle?.projects);
      writeJson(join(staging, 'github.json'), bundle?.github);
      writeJson(join(staging, 'en.json'), bundle?.en);
    });
  });
  if (!bundle) fail('内容同步失败');
  return bundle;
}
