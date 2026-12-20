/**
 * 依赖输入：可选外部内容仓目录，以及仓库内 posts/background/projects/businesses/social/github 快照。
 * 目标输出：web/data/.generated 的内容 JSON，以及 web/public/writing/<slug>/ 配图。
 * 任务边界：只做构建期同步与快照回退；不覆盖 git 跟踪快照。显式目录无效时抛错。
 */
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  type BusinessCatalog,
  type Codehuan,
  type ContentPost,
  type ContentProjects,
  type ContentSection,
  type Profile,
  parseBusiness,
  parseChatContext,
  parseCodehuan,
  parseGithubStats,
  parseProfile,
  parseProjectsYaml,
  parsePublishedPosts,
  parseWebsite,
  parseXStats,
  type WebsiteCatalog,
  type XStats,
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
    featured: textField(value, 'slug') === 'my-tech-stack',
    ...(lead ? { lead } : {}),
    sections: value.sections.map((item) => snapshotSection(item as Section)),
    images: [],
  };
}

function snapshotSections(text: string) {
  const sections = new Map<string, string[]>();
  let current: string | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const heading = /^##\s+([A-G])\.\s*(.*)$/.exec(line);
    if (heading?.[1]) {
      current = heading[1];
      sections.set(current, []);
    } else if (/^##\s+/.test(line)) {
      current = null;
    } else if (current && line.startsWith('- ')) {
      sections.get(current)?.push(line.slice(2).trim());
    }
  }
  const items = (id: string) => {
    const found = sections.get(id);
    if (!found?.length) fail(`快照 background.json 缺少 ## ${id}. 节`);
    return found;
  };
  return { items };
}

const FEATURED_VALUE_TITLES = new Set([
  '优雅胜于优化',
  '不完美的代码也值得分享',
  '允许带着不完善先上线',
  '先弄懂再评价',
]);

function snapshotValue(line: string) {
  const colonIndex = line.indexOf('：');
  const periodIndex = line.indexOf('。');
  const splitAt =
    colonIndex > 0 && (periodIndex < 0 || colonIndex < periodIndex)
      ? colonIndex
      : periodIndex;
  if (splitAt > 0 && splitAt < line.length - 1) {
    return {
      title: line.slice(0, splitAt),
      detail: line.slice(splitAt + 1).trim(),
    };
  }
  return { title: line.replace(/[。：]$/, ''), detail: line };
}

function snapshotProfile(text: string, site: Record<string, unknown>): Profile {
  const { items } = snapshotSections(text);
  const identity = items('A');
  const location =
    identity
      .map((item) => /^在(.+?)[。.]?$/.exec(item)?.[1]?.trim())
      .find(Boolean) ?? '广州';
  const email = typeof site.email === 'string' ? site.email : '';
  const github = typeof site.github === 'string' ? site.github : '';
  const x = typeof site.x === 'string' ? site.x : '';
  if (!email || !github || !x) fail('快照 config.json 缺少账号');
  return {
    person: {
      legalName: typeof site.legalName === 'string' ? site.legalName : '宋子桓',
      nickname: typeof site.person === 'string' ? site.person : '小桓',
      role: '独立开发者兼开源程序员',
      location,
    },
    bio: {
      intro: identity.join(''),
      focus: items('C').join('\n\n'),
    },
    timeline: items('B')
      .map((line) => {
        const match = /^(\d{4}[^：:]*)[：:]\s*(.+)$/.exec(line);
        return match?.[1] && match[2]
          ? { period: match[1].trim(), summary: match[2].trim() }
          : null;
      })
      .filter((item): item is { period: string; summary: string } => !!item),
    values: items('D')
      .map(snapshotValue)
      .filter((item) =>
        FEATURED_VALUE_TITLES.has(item.title.replace(/。$/, '')),
      ),
    accounts: {
      email: { value: email, link: `mailto:${email}` },
      github: {
        value: github.split('/').pop() ?? 'SongZihuan',
        link: github,
      },
      x: {
        value: `@${x.split('/').pop() ?? 'songzihuan0630'}`,
        link: x,
      },
    },
  };
}

function snapshotCodehuan(
  site: Record<string, unknown>,
  profile: Profile,
): Codehuan {
  const github = profile.accounts.github.link;
  const x = profile.accounts.x.link;
  const email = profile.accounts.email.link;
  return {
    name: typeof site.name === 'string' ? site.name : '代码小桓',
    type: '数字空间',
    owner: `${profile.person.legalName}（${profile.person.nickname}）`,
    location: profile.person.location,
    intro: [
      `这是${profile.person.legalName}（${profile.person.nickname}）的数字空间——「${typeof site.name === 'string' ? site.name : '代码小桓'}」。`,
      '小桓独立开源开发者。以前主要写 Go 后端，也做 Linux 运维和云服务部署；现在的开发栈偏 TypeScript，部署偏 Cloudflare。',
      '小桓在 GitHub 上分享了许多有意思的开源项目，从网络工具、运维工具到几门自己设计的编程语言。另外还发布了若干经验分享文章，内容包括：如何让 Agent 拆模块、开发与部署的技术栈怎么选。',
      '接待访客的前台员工叫小码，负责在网站回答关于小桓、业务和开源项目的问题。',
    ].join('\n\n'),
    receptionist: {
      name: '小码',
      role: '前台接待员',
      intro:
        '小码是「代码小桓」的前台接待员，在网站上接待访客，介绍负责人小桓、网站里的业务和开源项目。',
    },
    licensing: { articles: 'CC BY 4.0', code: '以各仓库 LICENSE 为准' },
    contacts: {
      items: [
        { name: '邮箱', value: profile.accounts.email.value, link: email },
        { name: 'GitHub', value: profile.accounts.github.value, link: github },
        { name: 'X', value: profile.accounts.x.value, link: x },
        { name: '公众号 / 知乎', value: '搜索「代码小桓」' },
      ],
      tips: '合作、勘误和技术交流，请直接发邮件给宋子桓（小桓）。',
      impersonationNote: '未列在此处的同名账号均非本人。',
    },
    announcements: [{ text: '负责人「小桓」近日外出休假。' }],
    quickLinks: [
      { label: '前台小码答疑', url: '/office/chat', badge: '新' },
      { label: '认识负责人小桓', url: '/about' },
      { label: '浏览全部项目', url: '/projects' },
      { label: '阅读文章', url: '/writing' },
    ],
    headerLinks: [
      { label: 'GitHub', url: github },
      { label: 'X', url: x },
      { label: '联系方式', url: '/about#contact' },
    ],
    footerLinks: [
      { label: 'GitHub', url: github },
      { label: 'X', url: x },
      { label: '邮箱', url: email },
      { label: '小桓工具箱', url: 'https://tools.song-zh.com' },
    ],
  };
}

function snapshotProjects(webRoot: string): ContentProjects {
  const parsed = parseProjectsYaml(
    JSON.stringify(
      readJson(join(webRoot, 'data/projects.json'), '快照 projects.json'),
    ),
  );
  return {
    owner: parsed.owner,
    projects: parsed.projects.map((item, index) => ({
      ...item,
      featured: index < 12,
    })),
  };
}

function snapshotBusiness(webRoot: string): BusinessCatalog {
  const data = readJson(
    join(webRoot, 'businesses.json'),
    '快照 businesses.json',
  );
  if (!isRecord(data) || !Array.isArray(data.businesses)) {
    fail('快照 businesses.json 无效');
  }
  const businesses = data.businesses.map((item, index) => {
    if (!isRecord(item)) fail(`快照 businesses.json 第 ${index + 1} 项无效`);
    const role = typeof item.role === 'string' ? item.role : '业务';
    return {
      id: textField(item, 'id'),
      name: textField(item, 'name'),
      tagline: textField(item, 'tagline'),
      summary: textField(item, 'description'),
      url: textField(item, 'url'),
      status: '已上线' as const,
      tags: [role],
    };
  });
  if (!businesses.some((item) => item.id === 'toolbox')) {
    businesses.push({
      id: 'toolbox',
      name: '小桓工具箱',
      tagline: '图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录',
      summary: '图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录',
      url: 'https://tools.song-zh.com',
      status: '已上线',
      tags: ['在线工具'],
    });
  }
  return { businesses };
}

function snapshotWebsite(site: Record<string, unknown>): WebsiteCatalog {
  const filings = Array.isArray(site.filings) ? site.filings : [];
  const icp = filings[0];
  const police = filings[1];
  if (!isRecord(icp) || !isRecord(police)) fail('快照 config.json 缺少备案');
  return {
    'song-zh.com': {
      copyright: {
        name: typeof site.legalName === 'string' ? site.legalName : '宋子桓',
        startYear: 2025,
      },
      filing: {
        icp: { number: textField(icp, 'label'), url: textField(icp, 'url') },
        publicSecurity: {
          number: textField(police, 'label'),
          url: textField(police, 'url'),
        },
      },
    },
  };
}

function snapshotXStats(webRoot: string): XStats {
  const data = readJson(join(webRoot, 'data/social.json'), '快照 social.json');
  if (!isRecord(data) || !isRecord(data.x)) fail('快照 social.json 无效');
  return parseXStats(JSON.stringify(data.x));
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
        readText(join(contentDir, 'chat-context.md'), 'chat-context.md'),
      ),
      projects: parseProjectsYaml(
        readText(join(contentDir, 'projects.yml'), 'projects.yml'),
      ),
      github: parseGithubStats(
        readText(join(contentDir, 'stats/github.json'), 'stats/github.json'),
      ),
      x: parseXStats(
        readText(join(contentDir, 'stats/x.json'), 'stats/x.json'),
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
  const config = readJson(join(webRoot, 'config.json'), '快照 config.json');
  if (!isRecord(config) || !isRecord(config.site))
    fail('快照 config.json 无效');
  const profile = snapshotProfile(background.text, config.site);
  if (profile.timeline.length === 0) fail('快照 background.json 缺少时间线');
  return {
    posts: { posts: postsJson.posts.map(snapshotPost) },
    profile,
    codehuan: snapshotCodehuan(config.site, profile),
    business: snapshotBusiness(webRoot),
    website: snapshotWebsite(config.site),
    chatContext: {
      title: '前台接待员小码的背景资料与回答约束',
      description: '对话上下文',
      body: background.text.trim(),
    },
    projects: snapshotProjects(webRoot),
    github: parseGithubStats(
      readText(
        join(webRoot, 'data/github-snapshot.json'),
        '快照 github-snapshot.json',
      ),
    ),
    x: snapshotXStats(webRoot),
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
      writeJson(join(staging, 'codehuan.json'), bundle?.codehuan);
      writeJson(join(staging, 'business.json'), bundle?.business);
      writeJson(join(staging, 'website.json'), bundle?.website);
      writeJson(join(staging, 'chat-context.json'), bundle?.chatContext);
      writeJson(join(staging, 'projects.json'), bundle?.projects);
      writeJson(join(staging, 'github.json'), bundle?.github);
      writeJson(join(staging, 'x.json'), bundle?.x);
    });
  });
  if (!bundle) fail('内容同步失败');
  return bundle;
}
