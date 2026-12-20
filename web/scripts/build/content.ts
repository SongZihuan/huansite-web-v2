/**
 * 依赖输入：huansite-content 的 Markdown、YAML 与文章资源，或仓库 JSON 快照。
 * 目标输出：构建期使用的文章、个人介绍、聊天上下文和项目数据。
 * 任务边界：解析和校验内容，不访问网络、不读取密钥、不渲染页面。
 */
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { Post, PostSection } from '../../app/lib/post-model.ts';

type ContentBundle = {
  readonly posts: readonly Post[];
  readonly projects: unknown;
  readonly profile: string;
  readonly chatContext: string;
};

type MarkdownSection = PostSection & { markdown?: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringField(
  value: Record<string, unknown>,
  field: string,
  fallback?: string,
): string {
  const fieldValue = value[field] ?? fallback;
  if (typeof fieldValue !== 'string' || !fieldValue.trim()) {
    throw new Error(`文章 frontmatter 缺少 ${field}`);
  }
  return fieldValue.trim();
}

function headingText(value: string): string {
  return value
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~]/g, '')
    .trim();
}

function headingId(value: string, slug: string): { heading: string; id: string } {
  const explicit = /\s+\{#([^}\s]+)\}\s*$/.exec(value);
  const rawHeading = explicit ? value.slice(0, explicit.index).trim() : value;
  const heading = headingText(rawHeading);
  if (!heading) throw new Error(`文章 ${slug} 存在空标题`);
  const id =
    explicit?.[1] ??
    heading
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') ??
    slug;
  return { heading, id: id || slug };
}

function readFrontmatter(source: string): {
  metadata: Record<string, unknown>;
  body: string;
} {
  const match = /^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/.exec(source);
  if (!match) throw new Error('文章缺少 YAML frontmatter');
  const metadata = parseYaml(match[1] ?? '');
  if (!isRecord(metadata)) throw new Error('文章 frontmatter 格式无效');
  return { metadata, body: source.slice(match[0].length) };
}

function markdownPost(slug: string, source: string): Post | null {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`文章 slug 无效：${slug}`);
  }
  const { metadata, body } = readFrontmatter(source);
  if (metadata.draft === true) return null;

  const title = stringField(metadata, 'title');
  const description = stringField(metadata, 'description', metadata.summary as string);
  const publishedAtValue = metadata.publishedAt ?? metadata.date;
  const publishedAt =
    typeof publishedAtValue === 'string' ? publishedAtValue : undefined;
  const updatedAt =
    typeof metadata.updatedAt === 'string' ? metadata.updatedAt : undefined;
  const seoTitle =
    typeof metadata.seoTitle === 'string' && metadata.seoTitle.trim()
      ? metadata.seoTitle.trim()
      : undefined;

  const leadLines: string[] = [];
  const sections: MarkdownSection[] = [];
  let currentSection: MarkdownSection | undefined;
  let currentSubsection: MarkdownSection | undefined;

  for (const line of body.split(/\r?\n/)) {
    const heading = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const depth = heading[1]?.length;
      const value = heading[2] ?? '';
      if (depth === 2) {
        const parsed = headingId(value, slug);
        currentSection = {
          ...parsed,
          blocks: [],
          subsections: [],
        };
        sections.push(currentSection);
        currentSubsection = undefined;
        continue;
      }
      if (depth === 3 && currentSection) {
        const parsed = headingId(value, slug);
        currentSubsection = { ...parsed, blocks: [] };
        currentSection.subsections = [
          ...(currentSection.subsections ?? []),
          currentSubsection,
        ];
        continue;
      }
    }

    if (currentSubsection) {
      currentSubsection.markdown = `${currentSubsection.markdown ?? ''}${line}\n`;
    } else if (currentSection) {
      currentSection.markdown = `${currentSection.markdown ?? ''}${line}\n`;
    } else {
      leadLines.push(line);
    }
  }

  const trimSection = (section: MarkdownSection): PostSection => ({
    ...section,
    markdown: section.markdown?.trim() ?? '',
    ...(section.subsections
      ? { subsections: section.subsections.map(trimSection) }
      : {}),
  });
  const leadMarkdown = leadLines.join('\n').trim();

  return {
    slug,
    title,
    description,
    metaDescription: stringField(metadata, 'metaDescription', description),
    shortDescription: stringField(metadata, 'shortDescription', description),
    ...(seoTitle ? { seoTitle } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
    ...(leadMarkdown ? { leadMarkdown } : {}),
    sections: sections.map(trimSection),
    assetBase: `/content/posts/${slug}/`,
  };
}

function validateProjects(value: unknown): unknown {
  if (!isRecord(value) || typeof value.owner !== 'string') {
    throw new Error('projects.yml 缺少 owner');
  }
  if (!Array.isArray(value.projects) || value.projects.length === 0) {
    throw new Error('projects.yml 缺少 projects');
  }
  for (const project of value.projects) {
    if (
      !isRecord(project) ||
      ['repo', 'name', 'summary', 'category', 'language'].some(
        (field) => typeof project[field] !== 'string',
      )
    ) {
      throw new Error('projects.yml 项目字段无效');
    }
  }
  return value;
}

function imageFiles(source: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const path = join(source, entry.name);
    if (entry.isSymbolicLink()) throw new Error('内容目录不能包含符号链接');
    if (entry.isDirectory()) {
      files.push(...imageFiles(path));
    } else if (
      entry.isFile() &&
      /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(entry.name)
    ) {
      files.push(path);
    }
  }
  return files;
}

function copyPostAssets(source: string, destination: string): void {
  mkdirSync(destination, { recursive: true });
  const postsDir = join(source, 'posts');
  for (const entry of readdirSync(postsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
    const postDir = join(postsDir, slug);
    for (const file of imageFiles(postDir)) {
      const pathWithinPost = relative(postDir, file);
      if (pathWithinPost.startsWith(`..${sep}`)) {
        throw new Error('文章图片路径超出文章目录');
      }
      const target = join(destination, slug, pathWithinPost);
      mkdirSync(join(target, '..'), { recursive: true });
      copyFileSync(file, target);
    }
  }
}

export function readContentDirectory(source: string): ContentBundle {
  const root = resolve(source);
  const postsRoot = join(root, 'posts');
  const profilePath = join(root, 'profile.md');
  const chatContextPath = join(root, 'chat-context.md');
  const projectsPath = join(root, 'projects.yml');
  if (
    !statSync(root).isDirectory() ||
    !statSync(postsRoot).isDirectory() ||
    !statSync(profilePath).isFile() ||
    !statSync(chatContextPath).isFile() ||
    !statSync(projectsPath).isFile()
  ) {
    throw new Error('内容目录缺少 posts、profile.md、chat-context.md 或 projects.yml');
  }

  const posts: Post[] = [];
  const directories = readdirSync(postsRoot, { withFileTypes: true });
  for (const entry of directories) {
    if (!entry.isDirectory()) continue;
    const markdownPath = join(postsRoot, entry.name, 'index.md');
    if (!statSync(markdownPath, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`文章缺少 index.md：${entry.name}`);
    }
    const post = markdownPost(entry.name, readFileSync(markdownPath, 'utf8'));
    if (post) posts.push(post);
  }
  if (posts.length === 0) throw new Error('内容目录没有可发布文章');

  const profile = readFileSync(profilePath, 'utf8').trim();
  const chatContext = readFileSync(chatContextPath, 'utf8').trim();
  if (!profile || !chatContext) throw new Error('个人介绍或聊天上下文为空');
  const projects = validateProjects(parseYaml(readFileSync(projectsPath, 'utf8')));
  return { posts, projects, profile, chatContext };
}

export function readSnapshotContent(options: {
  postsPath: string;
  projectsPath: string;
  backgroundPath: string;
}): ContentBundle {
  const postsData = JSON.parse(readFileSync(options.postsPath, 'utf8')) as {
    posts: Post[];
  };
  const projects = validateProjects(
    JSON.parse(readFileSync(options.projectsPath, 'utf8')),
  );
  const background = JSON.parse(readFileSync(options.backgroundPath, 'utf8')) as {
    text: string;
  };
  const profileEnd = background.text.search(/^## H\./m);
  const profile =
    profileEnd < 0
      ? background.text.trim()
      : background.text.slice(0, profileEnd).trim();
  return {
    posts: postsData.posts.filter(
      (post) => (post as Post & { draft?: boolean }).draft !== true,
    ),
    projects,
    profile,
    chatContext: background.text.trim(),
  };
}

export function writeContentBundle(
  destination: string,
  bundle: ContentBundle,
  sourceDir?: string,
  assetDestination?: string,
): void {
  mkdirSync(destination, { recursive: true });
  for (const [name, value] of Object.entries({
    posts: { posts: bundle.posts },
    projects: bundle.projects,
    profile: { text: bundle.profile },
    'chat-context': { text: bundle.chatContext },
  })) {
    const path = join(destination, `${name}.json`);
    const serialized = `${JSON.stringify(value, null, 2)}\n`;
    const tempPath = `${path}.tmp`;
    writeFileSync(tempPath, serialized);
    renameSync(tempPath, path);
  }
  if (sourceDir && assetDestination) {
    rmSync(assetDestination, { recursive: true, force: true });
    copyPostAssets(sourceDir, assetDestination);
  }
}
