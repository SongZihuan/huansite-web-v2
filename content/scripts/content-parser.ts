/**
 * 依赖输入：独立内容仓的文本：posts/<slug>/index.md、profile.yml、codehuan.yml、
 *   business.yml、website.yml、projects.yml、chat/context.md、chat/persona.yml、
 *   stats/*.json。
 * 目标输出：文章（含 featured）、个人档案、品牌资料、业务（含 featured）、站点备案、项目白名单、
 *   对话背景、对话人设与统计快照。
 * 任务边界：只做纯解析与校验，不读盘、不拉仓库、不渲染。draft: true 由 parsePublishedPosts 过滤。
 */
import { parse as parseYaml } from 'yaml';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const HEADING = /^(#{2,3})\s+(.+?)(?:\s+\{#([A-Za-z0-9._:-]+)\})?\s*$/;
const IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const PROJECT_KEYS = ['owner', 'projects'] as const;
const PROJECT_ITEM_KEYS = [
  'repo',
  'name',
  'summary',
  'category',
  'language',
  'featured',
] as const;
const REPO_NAME = /^[A-Za-z0-9._-]+$/;
const BUSINESS_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BUSINESS_STATUSES = ['已上线', '开发中', '已下线'] as const;
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const X_HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const SITE_LINK = /^(\/|https?:\/\/|mailto:)/;
const CONTACT_LINK = /^(https?:\/\/|mailto:)/;
// 站内路径以单个 / 开头（排除 // 与 /\\ 这类协议相对地址），外链只允许 http(s)。
const ANNOUNCE_URL = /^(\/(?![\\/])|https?:\/\/)/;
const HTTPS = /^https:\/\//;

export type ContentSection = {
  readonly id: string;
  readonly heading: string;
  readonly markdown: string;
  readonly subsections?: readonly ContentSection[];
};
export type ContentPost = {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly publishedAt: string;
  readonly updatedAt?: string;
  readonly seoTitle?: string;
  readonly metaDescription: string;
  readonly shortDescription: string;
  readonly tags: readonly string[];
  readonly draft: boolean;
  readonly featured: boolean;
  readonly category?: string;
  readonly lead?: string;
  readonly sections: readonly ContentSection[];
  readonly images: readonly string[];
};
export type ContentProject = {
  readonly repo: string;
  readonly name: string;
  readonly summary: string;
  readonly category: string;
  readonly language: string;
  readonly featured: boolean;
};
export type ContentProjects = {
  readonly owner: string;
  readonly projects: readonly ContentProject[];
};
export type ContentDocument = {
  readonly title: string;
  readonly description: string;
  readonly body: string;
};
export type ChatPersona = {
  readonly name: string;
  readonly role: string;
  readonly intro: string;
  readonly rules: readonly string[];
};
export type ProfileAccount = {
  readonly value: string;
  readonly link: string;
};
export type Profile = {
  readonly person: {
    readonly legalName: string;
    readonly nickname: string;
    readonly role: string;
    readonly location: string;
  };
  readonly bio: { readonly intro: string; readonly focus: string };
  readonly timeline: readonly {
    readonly period: string;
    readonly summary: string;
  }[];
  readonly values: readonly {
    readonly title: string;
    readonly detail: string;
  }[];
  readonly accounts: {
    readonly email: ProfileAccount;
    readonly github: ProfileAccount;
    readonly x: ProfileAccount;
  };
};
export type CodehuanLink = {
  readonly label: string;
  readonly url: string;
  readonly badge?: string;
};
export type Codehuan = {
  readonly name: string;
  readonly type: string;
  readonly owner: string;
  readonly location: string;
  readonly intro: string;
  readonly receptionist: {
    readonly name: string;
    readonly role: string;
    readonly intro: string;
  };
  readonly licensing: { readonly articles: string; readonly code: string };
  readonly contacts: {
    readonly items: readonly {
      readonly name: string;
      readonly value: string;
      readonly link?: string;
    }[];
    readonly tips: string;
    readonly impersonationNote: string;
  };
  readonly announcements: readonly {
    readonly text: string;
    readonly url?: string;
    readonly linkLabel?: string;
  }[];
  readonly quickLinks: readonly CodehuanLink[];
  readonly headerLinks: readonly {
    readonly label: string;
    readonly url: string;
  }[];
  readonly footerLinks: readonly {
    readonly label: string;
    readonly url: string;
  }[];
};
export type BusinessItem = {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly summary?: string;
  readonly url: string;
  readonly status: string;
  readonly tags: readonly string[];
  readonly featured: boolean;
  readonly note?: string;
  readonly pricing?: string;
};
export type BusinessCatalog = { readonly businesses: readonly BusinessItem[] };
export type WebsiteSite = {
  readonly copyright: { readonly name: string; readonly startYear: number };
  readonly filing: {
    readonly icp: { readonly number: string; readonly url: string };
    readonly publicSecurity: { readonly number: string; readonly url: string };
  };
};
export type WebsiteCatalog = Readonly<Record<string, WebsiteSite>>;
export type GithubStats = {
  readonly version: 1;
  readonly generatedAt: string;
  readonly contributions: {
    readonly total: number;
    readonly days: readonly { readonly date: string; readonly count: number }[];
  };
  readonly repos: Readonly<
    Record<
      string,
      {
        readonly stars: number;
        readonly language: string | null;
        readonly committedAt: string;
        readonly description: string | null;
        readonly url: string;
      }
    >
  >;
};
export type XStats = {
  readonly handle: string;
  readonly followers: number;
  readonly asOf: string;
};
export type PostSource = { readonly slug: string; readonly source: string };
type BodyWalk = {
  slug: string;
  seen: Set<string>;
  h2: number;
  h3: number;
  lead: string;
  fences: readonly string[];
  sections: ContentSection[];
  current: OpenSection | null;
};

type MapData = Record<string, unknown>;
type OpenSection = {
  id: string;
  heading: string;
  markdown: string;
  subsections: ContentSection[];
};

function fail(message: string): never {
  throw new Error(message);
}
function isRecord(value: unknown): value is MapData {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function requiredText(data: MapData, key: string, label: string): string {
  const value = data[key];
  if (typeof value !== 'string' || !value.trim()) fail(`${label} 缺少 ${key}`);
  return value.trim();
}
function optionalText(data: MapData, key: string, label: string) {
  return data[key] == null ? undefined : requiredText(data, key, label);
}
function nonEmptyText(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim())
    fail(`${label} 必须是非空字符串`);
  return value;
}
function rejectUnknown(
  data: MapData,
  allowed: readonly string[],
  label: string,
) {
  for (const key of Object.keys(data)) {
    if (!allowed.includes(key)) fail(`${label} 含未知字段 ${key}`);
  }
}
function parseYamlMap(source: string, label: string): MapData {
  let parsed: unknown;
  try {
    parsed = parseYaml(source);
  } catch {
    fail(`${label} 无法解析`);
  }
  if (!isRecord(parsed)) fail(`${label} 顶层必须是映射`);
  return parsed;
}
function parseJsonMap(source: string, label: string): MapData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    fail(`${label} 无法解析`);
  }
  if (!isRecord(parsed)) fail(`${label} 顶层必须是映射`);
  return parsed;
}
function requiredMap(data: MapData, key: string, label: string): MapData {
  const value = data[key];
  if (!isRecord(value)) fail(`${label} 缺少 ${key}`);
  return value;
}
function requiredList(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) fail(`${label} 至少 1 条`);
  return value;
}
function optionalBool(data: MapData, key: string, label: string): boolean {
  if (data[key] == null) return false;
  if (typeof data[key] !== 'boolean') fail(`${label} 的 ${key} 必须是布尔值`);
  return data[key];
}
function matchText(value: unknown, pattern: RegExp, label: string): string {
  const text = nonEmptyText(value, label).trim();
  if (!pattern.test(text)) fail(`${label} 格式无效`);
  return text;
}
function splitFrontmatter(source: string, label: string) {
  const match = FRONTMATTER.exec(source.replace(/^\uFEFF/, ''));
  if (!match?.[1]) fail(`${label} 缺少 YAML frontmatter`);
  return {
    data: parseYamlMap(match[1], `${label} 的 YAML frontmatter`),
    body: match[2] ?? '',
  };
}
function parseDate(value: unknown, key: string): string {
  if (typeof value === 'string' && DATE.test(value)) return value;
  fail(`文章 的 ${key} 必须是 YYYY-MM-DD`);
}
function parseTags(value: unknown): readonly string[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    fail('文章 的 tags 必须是字符串数组');
  }
  return value.map((item) => item.trim()).filter(Boolean);
}

export function collectRelativeImages(markdown: string): string[] {
  const found: string[] = [];
  for (const match of markdown.matchAll(IMAGE)) {
    const src = match[1] ?? '';
    if (!src || src.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(src))
      continue;
    if (src.split(/[\\/]/).includes('..') || found.includes(src)) continue;
    found.push(src);
  }
  return found;
}

function headingOf(line: string) {
  const match = HEADING.exec(line);
  if (!match?.[1] || !match[2]?.trim()) return null;
  return {
    level: match[1].length as 2 | 3,
    heading: match[2].trim(),
    id: match[3],
  };
}
function takeId(id: string, seen: Set<string>): string {
  if (seen.has(id)) fail(`文章 分节锚点重复：${id}`);
  seen.add(id);
  return id;
}
function fenceOpen(line: string): string | null {
  const match = FENCE.exec(line);
  if (!match?.[2] || (match[2][0] === '`' && (match[3] ?? '').includes('`')))
    return null;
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
function maskFences(body: string): { masked: string; fences: string[] } {
  const fences: string[] = [];
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const open = fenceOpen(lines[i] ?? '');
    if (!open) continue;
    let end = i + 1;
    while (end < lines.length && !fenceClose(lines[end] ?? '', open)) end += 1;
    if (end >= lines.length) fail('文章 代码块没有结束');
    fences.push(lines.slice(i, end + 1).join('\n'));
    lines.splice(i, end - i + 1, `\0FENCE${fences.length - 1}\0`);
  }
  return { masked: lines.join('\n'), fences };
}
function cleanMarkdown(text: string, fences: readonly string[]): string {
  return text
    .replace(/\0FENCE(\d+)\0/g, (_, i) => fences[Number(i)] ?? '')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}
function flushSection(
  current: OpenSection | null,
  sections: ContentSection[],
  fences: readonly string[],
) {
  if (!current) return;
  sections.push({
    id: current.id,
    heading: current.heading,
    markdown: cleanMarkdown(current.markdown, fences),
    ...(current.subsections.length ? { subsections: current.subsections } : {}),
  });
}

function parseBody(body: string, slug: string) {
  const { masked, fences } = maskFences(body);
  const sections: ContentSection[] = [];
  const seen = new Set<string>();
  const state = {
    slug,
    seen,
    fences,
    sections,
    current: null as OpenSection | null,
    h2: 0,
    h3: 0,
    lead: '',
  };
  for (const chunk of masked.split(/(?=^#{2,3}\s)/m))
    consumeChunk(chunk, state);
  flushSection(state.current, sections, fences);
  const leadText = cleanMarkdown(state.lead, fences);
  return { ...(leadText ? { lead: leadText } : {}), sections, masked };
}

function consumeChunk(chunk: string, state: BodyWalk) {
  const breakAt = chunk.indexOf('\n');
  const first = (breakAt < 0 ? chunk : chunk.slice(0, breakAt)).trimEnd();
  const rest = breakAt < 0 ? '' : chunk.slice(breakAt + 1);
  const heading = headingOf(first);
  if (!heading) {
    state.lead += chunk;
    return;
  }
  if (heading.level === 2) {
    flushSection(state.current, state.sections, state.fences);
    state.h2 += 1;
    state.h3 = 0;
    state.current = {
      id: takeId(heading.id ?? `${state.slug}-${state.h2}`, state.seen),
      heading: heading.heading,
      markdown: rest,
      subsections: [],
    };
    return;
  }
  if (!state.current) fail('文章 ### 小节必须位于 ## 之下');
  state.h3 += 1;
  state.current.subsections.push({
    id: takeId(heading.id ?? `${state.current.id}-${state.h3}`, state.seen),
    heading: heading.heading,
    markdown: cleanMarkdown(rest, state.fences),
  });
}

export function parsePost(source: string, expectedSlug?: string): ContentPost {
  const { data, body } = splitFrontmatter(source, '文章');
  const slug = requiredText(data, 'slug', '文章');
  if (expectedSlug && slug !== expectedSlug)
    fail(`文章 slug 与目录名不一致：${expectedSlug}`);
  const updatedAt =
    data.updatedAt == null ? undefined : parseDate(data.updatedAt, 'updatedAt');
  if (data.draft != null && typeof data.draft !== 'boolean')
    fail('文章 的 draft 必须是布尔值');
  const seoTitle = optionalText(data, 'seoTitle', '文章');
  const category = optionalText(data, 'category', '文章')?.trim();
  const parsed = parseBody(body, slug);
  return {
    slug,
    title: requiredText(data, 'title', '文章'),
    description: requiredText(data, 'description', '文章'),
    publishedAt: parseDate(data.publishedAt, 'publishedAt'),
    ...(updatedAt ? { updatedAt } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    metaDescription: requiredText(data, 'metaDescription', '文章'),
    shortDescription: requiredText(data, 'shortDescription', '文章'),
    tags: parseTags(data.tags),
    draft: data.draft === true,
    featured: optionalBool(data, 'featured', '文章'),
    ...(category ? { category } : {}),
    ...(parsed.lead ? { lead: parsed.lead } : {}),
    sections: parsed.sections,
    images: collectRelativeImages(parsed.masked),
  };
}

export function parsePublishedPosts(sources: readonly PostSource[]) {
  return sources
    .map((item) => parsePost(item.source, item.slug))
    .filter((p) => !p.draft);
}

function parseProject(item: unknown, index: number): ContentProject {
  const label = `projects.yml 第 ${index + 1} 项`;
  if (!isRecord(item)) fail(`${label} 必须是映射`);
  rejectUnknown(item, PROJECT_ITEM_KEYS, label);
  const repo = requiredText(item, 'repo', label);
  if (!REPO_NAME.test(repo)) fail(`${label} 的 repo 只能含字母、数字、.、_、-`);
  return {
    repo,
    name: requiredText(item, 'name', label),
    summary: requiredText(item, 'summary', label),
    category: requiredText(item, 'category', label),
    language: requiredText(item, 'language', label),
    featured: optionalBool(item, 'featured', label),
  };
}

export function parseProjectsYaml(source: string): ContentProjects {
  const data = parseYamlMap(source, 'projects.yml');
  rejectUnknown(data, PROJECT_KEYS, 'projects.yml');
  if (!Array.isArray(data.projects) || data.projects.length === 0)
    fail('projects.yml 缺少 projects');
  const projects = data.projects.map(parseProject);
  if (new Set(projects.map((item) => item.repo)).size !== projects.length)
    fail('projects.yml 的 repo 不能重复');
  return { owner: requiredText(data, 'owner', 'projects.yml'), projects };
}

function parseAccount(
  value: unknown,
  label: string,
  linkPattern: RegExp,
): ProfileAccount {
  if (!isRecord(value)) fail(`${label} 必须是映射`);
  rejectUnknown(value, ['value', 'link'], label);
  return {
    value: requiredText(value, 'value', label),
    link: matchText(value.link, linkPattern, `${label} 的 link`),
  };
}

export function parseProfile(source: string): Profile {
  const data = parseYamlMap(source, 'profile.yml');
  rejectUnknown(
    data,
    ['person', 'bio', 'timeline', 'values', 'accounts'],
    'profile.yml',
  );
  const person = requiredMap(data, 'person', 'profile.yml');
  rejectUnknown(
    person,
    ['legalName', 'nickname', 'role', 'location'],
    'profile.yml 的 person',
  );
  const bio = requiredMap(data, 'bio', 'profile.yml');
  rejectUnknown(bio, ['intro', 'focus'], 'profile.yml 的 bio');
  const accounts = requiredMap(data, 'accounts', 'profile.yml');
  rejectUnknown(accounts, ['email', 'github', 'x'], 'profile.yml 的 accounts');
  return {
    person: {
      legalName: requiredText(person, 'legalName', 'profile.yml 的 person'),
      nickname: requiredText(person, 'nickname', 'profile.yml 的 person'),
      role: requiredText(person, 'role', 'profile.yml 的 person'),
      location: requiredText(person, 'location', 'profile.yml 的 person'),
    },
    bio: {
      intro: requiredText(bio, 'intro', 'profile.yml 的 bio'),
      focus: requiredText(bio, 'focus', 'profile.yml 的 bio'),
    },
    timeline: requiredList(data.timeline, 'profile.yml 的 timeline').map(
      (item, index) => {
        const label = `profile.yml 的 timeline[${index}]`;
        if (!isRecord(item)) fail(`${label} 必须是映射`);
        rejectUnknown(item, ['period', 'summary'], label);
        return {
          period: requiredText(item, 'period', label),
          summary: requiredText(item, 'summary', label),
        };
      },
    ),
    values: requiredList(data.values, 'profile.yml 的 values').map(
      (item, index) => {
        const label = `profile.yml 的 values[${index}]`;
        if (!isRecord(item)) fail(`${label} 必须是映射`);
        rejectUnknown(item, ['title', 'detail'], label);
        return {
          title: requiredText(item, 'title', label),
          detail: requiredText(item, 'detail', label),
        };
      },
    ),
    accounts: {
      email: parseAccount(accounts.email, 'profile.yml 的 email', /^mailto:/),
      github: parseAccount(
        accounts.github,
        'profile.yml 的 github',
        /^https?:\/\//,
      ),
      x: parseAccount(accounts.x, 'profile.yml 的 x', /^https?:\/\//),
    },
  };
}

function parseAnnouncement(item: unknown, index: number) {
  const label = `codehuan.yml 的 announcements[${index}]`;
  if (!isRecord(item)) fail(`${label} 必须是映射`);
  rejectUnknown(item, ['text', 'url', 'linkLabel'], label);
  const url =
    item.url == null
      ? undefined
      : matchText(item.url, ANNOUNCE_URL, `${label} 的 url`);
  const linkLabel = optionalText(item, 'linkLabel', label);
  if (linkLabel && !url) fail(`${label} 填写 linkLabel 时必须有 url`);
  return {
    text: requiredText(item, 'text', label),
    ...(url ? { url } : {}),
    ...(linkLabel ? { linkLabel } : {}),
  };
}

function parseNamedLink(
  item: unknown,
  label: string,
  extra: readonly string[] = [],
): CodehuanLink {
  if (!isRecord(item)) fail(`${label} 必须是映射`);
  rejectUnknown(item, ['label', 'url', ...extra], label);
  const badge = extra.includes('badge')
    ? optionalText(item, 'badge', label)
    : undefined;
  return {
    label: requiredText(item, 'label', label),
    url: matchText(item.url, SITE_LINK, `${label} 的 url`),
    ...(badge ? { badge } : {}),
  };
}

export function parseCodehuan(source: string): Codehuan {
  const data = parseYamlMap(source, 'codehuan.yml');
  rejectUnknown(
    data,
    [
      'name',
      'type',
      'owner',
      'location',
      'intro',
      'receptionist',
      'licensing',
      'contacts',
      'announcements',
      'quickLinks',
      'headerLinks',
      'footerLinks',
    ],
    'codehuan.yml',
  );
  const receptionist = requiredMap(data, 'receptionist', 'codehuan.yml');
  rejectUnknown(
    receptionist,
    ['name', 'role', 'intro'],
    'codehuan.yml 的 receptionist',
  );
  const licensing = requiredMap(data, 'licensing', 'codehuan.yml');
  rejectUnknown(licensing, ['articles', 'code'], 'codehuan.yml 的 licensing');
  const contacts = requiredMap(data, 'contacts', 'codehuan.yml');
  rejectUnknown(
    contacts,
    ['items', 'tips', 'impersonationNote'],
    'codehuan.yml 的 contacts',
  );
  if (!Array.isArray(data.announcements))
    fail('codehuan.yml 缺少 announcements');
  if (!Array.isArray(data.quickLinks)) fail('codehuan.yml 缺少 quickLinks');
  if (!Array.isArray(data.headerLinks)) fail('codehuan.yml 缺少 headerLinks');
  if (!Array.isArray(data.footerLinks)) fail('codehuan.yml 缺少 footerLinks');
  return {
    name: requiredText(data, 'name', 'codehuan.yml'),
    type: requiredText(data, 'type', 'codehuan.yml'),
    owner: requiredText(data, 'owner', 'codehuan.yml'),
    location: requiredText(data, 'location', 'codehuan.yml'),
    intro: requiredText(data, 'intro', 'codehuan.yml'),
    receptionist: {
      name: requiredText(receptionist, 'name', 'codehuan.yml 的 receptionist'),
      role: requiredText(receptionist, 'role', 'codehuan.yml 的 receptionist'),
      intro: requiredText(
        receptionist,
        'intro',
        'codehuan.yml 的 receptionist',
      ),
    },
    licensing: {
      articles: requiredText(
        licensing,
        'articles',
        'codehuan.yml 的 licensing',
      ),
      code: requiredText(licensing, 'code', 'codehuan.yml 的 licensing'),
    },
    contacts: {
      items: requiredList(contacts.items, 'codehuan.yml 的 contacts.items').map(
        (item, index) => {
          const label = `codehuan.yml 的 contacts.items[${index}]`;
          if (!isRecord(item)) fail(`${label} 必须是映射`);
          rejectUnknown(item, ['name', 'value', 'link'], label);
          const link =
            item.link == null
              ? undefined
              : matchText(item.link, CONTACT_LINK, `${label} 的 link`);
          return {
            name: requiredText(item, 'name', label),
            value: requiredText(item, 'value', label),
            ...(link ? { link } : {}),
          };
        },
      ),
      tips: requiredText(contacts, 'tips', 'codehuan.yml 的 contacts'),
      impersonationNote: requiredText(
        contacts,
        'impersonationNote',
        'codehuan.yml 的 contacts',
      ),
    },
    announcements: data.announcements.map((item, index) =>
      parseAnnouncement(item, index),
    ),
    quickLinks: data.quickLinks.map((item, index) =>
      parseNamedLink(item, `codehuan.yml 的 quickLinks[${index}]`, ['badge']),
    ),
    headerLinks: data.headerLinks.map((item, index) =>
      parseNamedLink(item, `codehuan.yml 的 headerLinks[${index}]`),
    ),
    footerLinks: data.footerLinks.map((item, index) =>
      parseNamedLink(item, `codehuan.yml 的 footerLinks[${index}]`),
    ),
  };
}

const BUSINESS_ITEM_KEYS = [
  'id',
  'name',
  'tagline',
  'summary',
  'url',
  'status',
  'tags',
  'note',
  'pricing',
  'featured',
] as const;

function parseBusinessItem(item: unknown, index: number): BusinessItem {
  const label = `business.yml 第 ${index + 1} 项`;
  if (!isRecord(item)) fail(`${label} 必须是映射`);
  rejectUnknown(item, BUSINESS_ITEM_KEYS, label);
  const id = requiredText(item, 'id', label);
  if (!BUSINESS_ID.test(id))
    fail(`${label} 的 id 只能含小写字母、数字和连字符`);
  const status = requiredText(item, 'status', label);
  if (!BUSINESS_STATUSES.includes(status as (typeof BUSINESS_STATUSES)[number]))
    fail(`${label} 的 status 无效`);
  const tags = requiredList(item.tags, `${label} 的 tags`).map(
    (tag, tagIndex) =>
      nonEmptyText(tag, `${label} 的 tags[${tagIndex}]`).trim(),
  );
  if (new Set(tags).size !== tags.length) fail(`${label} 的 tags 不能重复`);
  const summary = optionalText(item, 'summary', label);
  const note = optionalText(item, 'note', label);
  const pricing = optionalText(item, 'pricing', label);
  return {
    id,
    name: requiredText(item, 'name', label),
    tagline: requiredText(item, 'tagline', label),
    ...(summary ? { summary } : {}),
    url: matchText(item.url, HTTPS, `${label} 的 url`),
    status,
    tags,
    featured: optionalBool(item, 'featured', label),
    ...(note ? { note } : {}),
    ...(pricing ? { pricing } : {}),
  };
}

export function parseBusiness(source: string): BusinessCatalog {
  const data = parseYamlMap(source, 'business.yml');
  rejectUnknown(data, ['businesses'], 'business.yml');
  const businesses = requiredList(
    data.businesses,
    'business.yml 的 businesses',
  ).map(parseBusinessItem);
  if (new Set(businesses.map((item) => item.id)).size !== businesses.length)
    fail('business.yml 的 id 不能重复');
  return { businesses };
}

function parseFilingLink(value: unknown, label: string) {
  if (!isRecord(value)) fail(`${label} 必须是映射`);
  rejectUnknown(value, ['number', 'url'], label);
  return {
    number: requiredText(value, 'number', label),
    url: matchText(value.url, HTTPS, `${label} 的 url`),
  };
}

export function parseWebsite(source: string): WebsiteCatalog {
  const data = parseYamlMap(source, 'website.yml');
  const sites: Record<string, WebsiteSite> = {};
  for (const [domain, value] of Object.entries(data)) {
    if (!DOMAIN.test(domain)) fail(`website.yml 的域名无效：${domain}`);
    if (!isRecord(value)) fail(`website.yml 的 ${domain} 必须是映射`);
    rejectUnknown(value, ['copyright', 'filing'], `website.yml 的 ${domain}`);
    const copyright = requiredMap(
      value,
      'copyright',
      `website.yml 的 ${domain}`,
    );
    rejectUnknown(
      copyright,
      ['name', 'startYear'],
      `website.yml 的 ${domain} copyright`,
    );
    if (
      typeof copyright.startYear !== 'number' ||
      !Number.isInteger(copyright.startYear) ||
      copyright.startYear < 1900
    ) {
      fail(`website.yml 的 ${domain} startYear 必须是年份`);
    }
    const filing = requiredMap(value, 'filing', `website.yml 的 ${domain}`);
    rejectUnknown(
      filing,
      ['icp', 'publicSecurity'],
      `website.yml 的 ${domain} filing`,
    );
    sites[domain] = {
      copyright: {
        name: requiredText(
          copyright,
          'name',
          `website.yml 的 ${domain} copyright`,
        ),
        startYear: copyright.startYear,
      },
      filing: {
        icp: parseFilingLink(filing.icp, `website.yml 的 ${domain} icp`),
        publicSecurity: parseFilingLink(
          filing.publicSecurity,
          `website.yml 的 ${domain} publicSecurity`,
        ),
      },
    };
  }
  if (Object.keys(sites).length === 0) fail('website.yml 至少 1 个站点');
  return sites;
}

function parseGithubDay(item: unknown, index: number) {
  const label = `stats/github.json 的 days[${index}]`;
  if (!isRecord(item)) fail(`${label} 必须是映射`);
  rejectUnknown(item, ['date', 'count'], label);
  if (typeof item.date !== 'string' || !DATE.test(item.date))
    fail(`${label} 的 date 必须是 YYYY-MM-DD`);
  if (
    typeof item.count !== 'number' ||
    !Number.isInteger(item.count) ||
    item.count < 0
  )
    fail(`${label} 的 count 无效`);
  return { date: item.date, count: item.count };
}

function optionalStatText(value: unknown, label: string): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') fail(`${label} 无效`);
  return value;
}

function parseGithubRepo(key: string, item: unknown) {
  if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(key))
    fail(`stats/github.json 的仓库键无效：${key}`);
  if (!isRecord(item)) fail(`stats/github.json 的 ${key} 必须是映射`);
  rejectUnknown(
    item,
    ['stars', 'language', 'committedAt', 'description', 'url'],
    `stats/github.json 的 ${key}`,
  );
  if (
    typeof item.stars !== 'number' ||
    !Number.isInteger(item.stars) ||
    item.stars < 0
  )
    fail(`stats/github.json 的 ${key} stars 无效`);
  const committedAt = requiredText(
    item,
    'committedAt',
    `stats/github.json 的 ${key}`,
  );
  if (Number.isNaN(Date.parse(committedAt)))
    fail(`stats/github.json 的 ${key} committedAt 无效`);
  return {
    stars: item.stars,
    language: optionalStatText(
      item.language,
      `stats/github.json 的 ${key} language`,
    ),
    committedAt,
    description: optionalStatText(
      item.description,
      `stats/github.json 的 ${key} description`,
    ),
    url: matchText(
      item.url,
      /^https:\/\/github\.com\//,
      `stats/github.json 的 ${key} url`,
    ),
  };
}

export function parseGithubStats(source: string): GithubStats {
  const data = parseJsonMap(source, 'stats/github.json');
  rejectUnknown(
    data,
    ['version', 'generatedAt', 'contributions', 'repos'],
    'stats/github.json',
  );
  if (data.version !== 1) fail('stats/github.json 的 version 必须是 1');
  const generatedAt = requiredText(data, 'generatedAt', 'stats/github.json');
  if (Number.isNaN(Date.parse(generatedAt)))
    fail('stats/github.json 的 generatedAt 无效');
  const contributions = requiredMap(data, 'contributions', 'stats/github.json');
  rejectUnknown(
    contributions,
    ['total', 'days'],
    'stats/github.json 的 contributions',
  );
  if (
    typeof contributions.total !== 'number' ||
    !Number.isInteger(contributions.total) ||
    contributions.total < 0
  ) {
    fail('stats/github.json 的 contributions.total 无效');
  }
  const days = requiredList(
    contributions.days,
    'stats/github.json 的 contributions.days',
  ).map(parseGithubDay);
  const reposRaw = requiredMap(data, 'repos', 'stats/github.json');
  const repos: Record<string, GithubStats['repos'][string]> = {};
  for (const [key, item] of Object.entries(reposRaw)) {
    repos[key] = parseGithubRepo(key, item);
  }
  return {
    version: 1,
    generatedAt,
    contributions: { total: contributions.total, days },
    repos,
  };
}

export function parseXStats(source: string): XStats {
  const data = parseJsonMap(source, 'stats/x.json');
  rejectUnknown(data, ['handle', 'followers', 'asOf'], 'stats/x.json');
  const handle = requiredText(data, 'handle', 'stats/x.json');
  if (!X_HANDLE.test(handle)) fail('stats/x.json 的 handle 无效');
  if (
    typeof data.followers !== 'number' ||
    !Number.isInteger(data.followers) ||
    data.followers < 0
  ) {
    fail('stats/x.json 的 followers 无效');
  }
  const asOf = requiredText(data, 'asOf', 'stats/x.json');
  if (!DATE.test(asOf)) fail('stats/x.json 的 asOf 必须是 YYYY-MM-DD');
  return { handle, followers: data.followers, asOf };
}

export function parseChatContext(source: string): ContentDocument {
  const { data, body } = splitFrontmatter(source, 'chat/context.md');
  const text = body.trim();
  if (!text) fail('chat/context.md 正文不能为空');
  return {
    title: requiredText(data, 'title', 'chat/context.md'),
    description: requiredText(data, 'description', 'chat/context.md'),
    body: text,
  };
}

export function parseChatPersona(source: string): ChatPersona {
  const data = parseYamlMap(source, 'chat/persona.yml');
  rejectUnknown(data, ['name', 'role', 'intro', 'rules'], 'chat/persona.yml');
  return {
    name: requiredText(data, 'name', 'chat/persona.yml'),
    role: requiredText(data, 'role', 'chat/persona.yml'),
    intro: requiredText(data, 'intro', 'chat/persona.yml'),
    rules: requiredList(data.rules, 'chat/persona.yml 的 rules').map(
      (item, index) =>
        nonEmptyText(item, `chat/persona.yml 的 rules[${index}]`).trim(),
    ),
  };
}
