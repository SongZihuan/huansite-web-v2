/**
 * 依赖输入：#projects（web/data/projects.json 项目白名单）、#github-data（构建前抓取的
 * GitHub 数据，缺失时为种子快照）、#businesses 业务清单。
 * 目标输出：首页与 /projects 共用的项目目录 catalog，及筛选、语言统计、精选和日期格式化等纯函数。
 * 任务边界：只做数据合并与计算，不发请求、不涉及界面状态。抓取数据缺字段时用白名单里的值。
 */
import githubRaw from '#github-data' with { type: 'json' };
import projectsData from '#projects' with { type: 'json' };
import { type Business, businesses } from './businesses.ts';
import { type GithubData, parseGithubData } from './github-data.ts';

export type CatalogKind = 'business' | 'open-source';

export type CatalogItem = {
  readonly id: string;
  readonly kind: CatalogKind;
  readonly name: string;
  readonly summary: string;
  readonly description: string;
  readonly category: string;
  readonly url: string;
  readonly language: string | null;
  readonly stars: number | null;
  readonly pushedAt: string | null;
  readonly featured: boolean;
};

export type ProjectEntry = {
  readonly repo: string;
  readonly name: string;
  readonly summary: string;
  readonly category: string;
  readonly language?: string;
  readonly featured?: boolean;
};

export type CatalogFilter = 'all' | CatalogKind | `lang:${string}`;

export function projectItem(
  owner: string,
  entry: ProjectEntry,
  github: GithubData,
): CatalogItem {
  const key = `${owner}/${entry.repo}`;
  const stats = github.repos[key];
  return {
    id: key,
    kind: 'open-source',
    name: entry.name,
    summary: entry.summary,
    description: stats?.description ?? entry.summary,
    category: entry.category,
    url: stats?.url ?? `https://github.com/${key}`,
    language: stats?.language ?? entry.language ?? null,
    stars: stats?.stars ?? null,
    pushedAt: stats?.pushedAt ?? null,
    featured: entry.featured === true,
  };
}

export function businessItem(business: Business): CatalogItem {
  return {
    id: business.id,
    kind: 'business',
    name: business.name,
    summary: business.tagline,
    description: business.description,
    category: business.role,
    url: business.url,
    language: null,
    stars: null,
    pushedAt: null,
    featured: false,
  };
}

export function buildCatalog(input: {
  owner: string;
  projects: readonly ProjectEntry[];
  businesses: readonly Business[];
  github: GithubData;
}): CatalogItem[] {
  return [
    ...input.businesses.map(businessItem),
    ...input.projects.map((entry) =>
      projectItem(input.owner, entry, input.github),
    ),
  ];
}

export function filterCatalog(
  items: readonly CatalogItem[],
  filter: CatalogFilter,
): CatalogItem[] {
  if (filter === 'all') return [...items];
  if (filter.startsWith('lang:')) {
    const language = filter.slice('lang:'.length);
    return items.filter((item) => item.language === language);
  }
  return items.filter((item) => item.kind === filter);
}

/** 选中项在可见列表里时用它，否则用可见列表的第一项。 */
export function selectedItem(
  visible: readonly CatalogItem[],
  selectedId: string | null,
): CatalogItem | null {
  return visible.find((item) => item.id === selectedId) ?? visible[0] ?? null;
}

/** 出现过的语言与项目数，按数量降序、同数按名称。 */
export function catalogLanguages(
  items: readonly CatalogItem[],
): { language: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.language) {
      counts.set(item.language, (counts.get(item.language) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));
}

/** 白名单标了 featured 的开源项目，不足时按白名单顺序补齐。 */
export function featuredProjects(
  items: readonly CatalogItem[],
  limit = 3,
): CatalogItem[] {
  const projects = items.filter((item) => item.kind === 'open-source');
  const marked = projects.filter((item) => item.featured);
  const rest = projects.filter((item) => !item.featured);
  return [...marked, ...rest].slice(0, limit);
}

/** 语言名转成 CSS 类名后缀，例如 C++ 转成 c-plus-plus。 */
export function languageSlug(language: string | null): string {
  if (!language) return 'none';
  return (
    language
      .toLowerCase()
      .replace(/\+/g, '-plus')
      .replace(/#/g, '-sharp')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'other'
  );
}

/** ISO 时间转成 UTC 日期 YYYY-MM-DD，无效时返回 null。 */
export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString().slice(0, 10);
}

export const githubData: GithubData = parseGithubData(githubRaw);

export const catalog: readonly CatalogItem[] = buildCatalog({
  owner: projectsData.owner,
  projects: projectsData.projects,
  businesses,
  github: githubData,
});
