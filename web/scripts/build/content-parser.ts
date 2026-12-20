/**
 * 依赖输入：独立内容仓的文本：posts/<slug>/index.md、projects.yml、profile.md、chat-context.md。
 * 目标输出：文章（导语、##/### 分节、{#id} 锚点、相对配图）、项目白名单、对外介绍与对话上下文。
 * 任务边界：只做纯解析与校验，不读盘、不拉仓库、不渲染。draft: true 由 parsePublishedPosts 过滤。
 */
import { parse as parseYaml } from 'yaml';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const HEADING = /^(#{2,3})\s+(.+?)(?:\s+\{#([A-Za-z0-9._:-]+)\})?\s*$/;
const IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const PROFILE_SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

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
  readonly lead?: string;
  readonly sections: readonly ContentSection[];
  readonly images: readonly string[];
};
export type ContentProject = {
  readonly repo: string;
  readonly name: string;
  readonly summary: string;
  readonly category: string;
  readonly language?: string;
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
    const relative =
      !!src &&
      !src.startsWith('/') &&
      !/^[a-z][a-z0-9+.-]*:/i.test(src) &&
      !src.split(/[\\/]/).includes('..');
    if (relative && !found.includes(src)) found.push(src);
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
function restoreFences(text: string, fences: readonly string[]): string {
  return text.replace(/\0FENCE(\d+)\0/g, (_, i) => fences[Number(i)] ?? '');
}
function takeId(id: string, seen: Set<string>): string {
  if (seen.has(id)) fail(`文章 分节锚点重复：${id}`);
  seen.add(id);
  return id;
}
function maskFences(body: string): { masked: string; fences: string[] } {
  const fences: string[] = [];
  const masked = body
    .replace(/\r\n/g, '\n')
    .replace(/^```[\s\S]*?^```[^\n]*/gm, (block) => {
      fences.push(block);
      return `\0FENCE${fences.length - 1}\0`;
    });
  if (/^```/m.test(masked)) fail('文章 代码块没有结束');
  return { masked, fences };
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
    markdown: restoreFences(current.markdown, fences).trim(),
    ...(current.subsections.length ? { subsections: current.subsections } : {}),
  });
}

function parseBody(body: string, slug: string) {
  const { masked, fences } = maskFences(body);
  const sections: ContentSection[] = [];
  const seen = new Set<string>();
  let lead = '';
  let current: OpenSection | null = null;
  const state = { slug, seen, fences, sections, current, h2: 0, h3: 0, lead };
  for (const chunk of masked.split(/(?=^#{2,3}\s)/m)) {
    Object.assign(state, consumeChunk(chunk, state));
  }
  ({ current, lead } = state);
  flushSection(current, sections, fences);
  const leadText = restoreFences(lead, fences).trim();
  return { ...(leadText ? { lead: leadText } : {}), sections };
}

function consumeChunk(chunk: string, state: BodyWalk) {
  const breakAt = chunk.indexOf('\n');
  const first = (breakAt < 0 ? chunk : chunk.slice(0, breakAt)).trimEnd();
  const rest = breakAt < 0 ? '' : chunk.slice(breakAt + 1);
  const heading = headingOf(first);
  if (!heading) return { lead: state.lead + chunk };
  if (heading.level === 2) {
    flushSection(state.current, state.sections, state.fences);
    const h2 = state.h2 + 1;
    return {
      h2,
      h3: 0,
      current: {
        id: takeId(heading.id ?? `${state.slug}-${h2}`, state.seen),
        heading: heading.heading,
        markdown: rest,
        subsections: [] as ContentSection[],
      },
    };
  }
  if (!state.current) fail('文章 ### 小节必须位于 ## 之下');
  const h3 = state.h3 + 1;
  state.current.subsections.push({
    id: takeId(heading.id ?? `${state.current.id}-${h3}`, state.seen),
    heading: heading.heading,
    markdown: restoreFences(rest, state.fences).trim(),
  });
  return { h3 };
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
    ...parseBody(body, slug),
    images: collectRelativeImages(body),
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
  const language = optionalText(item, 'language', label);
  return {
    repo: requiredText(item, 'repo', label),
    name: requiredText(item, 'name', label),
    summary: requiredText(item, 'summary', label),
    category: requiredText(item, 'category', label),
    ...(language ? { language } : {}),
  };
}

export function parseProjectsYaml(source: string): ContentProjects {
  const data = parseYamlMap(source, 'projects.yml');
  if (!Array.isArray(data.projects) || data.projects.length === 0)
    fail('projects.yml 缺少 projects');
  const projects = data.projects.map(parseProject);
  if (new Set(projects.map((item) => item.repo)).size !== projects.length)
    fail('projects.yml 的 repo 不能重复');
  return { owner: requiredText(data, 'owner', 'projects.yml'), projects };
}

function parseDocument(
  source: string,
  label: string,
  letters: readonly string[],
) {
  const { data, body } = splitFrontmatter(source, label);
  const text = body.trim();
  for (const letter of letters) {
    if (!new RegExp(`^##\\s+${letter}\\.`, 'm').test(text)) {
      fail(`${label} 缺少 ## ${letter}. 节`);
    }
  }
  return {
    title: requiredText(data, 'title', label),
    description: requiredText(data, 'description', label),
    body: text,
  };
}

export function parseProfile(source: string): ContentDocument {
  const document = parseDocument(source, 'profile.md', PROFILE_SECTIONS);
  if (/^##\s+H\./m.test(document.body))
    fail('profile.md 不能包含 ## H. 回答约束');
  return document;
}

export function parseChatContext(source: string): ContentDocument {
  return parseDocument(source, 'chat-context.md', [...PROFILE_SECTIONS, 'H']);
}
