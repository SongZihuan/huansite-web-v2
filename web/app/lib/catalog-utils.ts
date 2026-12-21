/**
 * 依赖输入：项目白名单条目、GitHub 仓库统计与目录项列表（均由调用方传入，不直接读 JSON）。
 * 目标输出：项目目录的类型定义、合并计算、筛选、语言统计、分类汇总、锚点 ID 与日期格式化纯函数。
 * 任务边界：纯逻辑与类型模块，零数据文件依赖，可安全被客户端组件引用而不引入 JSON 数据。
 */
import { formatShanghaiIsoDate } from './date.ts';
import type { GithubData } from './github-data.ts';

export type CatalogKind = 'business' | 'open-source';

export type CatalogItem = {
  readonly id: string;
  readonly repo: string;
  readonly kind: CatalogKind;
  readonly name: string;
  readonly summary: string;
  readonly description: string;
  readonly category: string;
  readonly url: string;
  readonly language: string | null;
  readonly stars: number | null;
  /** 默认分支最新一次代码提交的时间。 */
  readonly committedAt: string | null;
  /** 内容仓 projects.yml 的 featured 标记。 */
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

export type CatalogCategorySummary = {
  readonly category: string;
  readonly count: number;
  readonly firstRepo: string;
};

export function projectAnchorId(repo: string): string {
  return `p-${repo}`;
}

export function categoryAnchorId(category: string): string {
  return `cat-${category}`;
}

export function projectItem(
  owner: string,
  entry: ProjectEntry,
  github: GithubData,
): CatalogItem {
  const key = `${owner}/${entry.repo}`;
  const stats = github.repos[key];
  return {
    id: key,
    repo: entry.repo,
    kind: 'open-source',
    name: entry.name,
    summary: entry.summary,
    description: entry.summary.trim() || stats?.description || '',
    category: entry.category,
    url: stats?.url ?? `https://github.com/${key}`,
    language: stats?.language ?? entry.language ?? null,
    stars: stats?.stars ?? null,
    committedAt: stats?.committedAt ?? null,
    featured: entry.featured === true,
  };
}

export function buildCatalog(input: {
  owner: string;
  projects: readonly ProjectEntry[];
  github: GithubData;
}): CatalogItem[] {
  return input.projects.map((entry) =>
    projectItem(input.owner, entry, input.github),
  );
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

/** ISO 时间转成 Asia/Shanghai 时区日期 YYYY-MM-DD，无效时返回 null。 */
export function formatDate(iso: string | null): string | null {
  return formatShanghaiIsoDate(iso);
}

/** 按分类首次出现的顺序汇总分类数和首个仓库名，供项目页锚点与首页侧栏使用。 */
export function catalogCategories(
  items: readonly CatalogItem[],
): CatalogCategorySummary[] {
  const map = new Map<string, { count: number; firstRepo: string }>();
  for (const item of items) {
    const existing = map.get(item.category);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(item.category, { count: 1, firstRepo: item.repo });
    }
  }
  return [...map.entries()].map(([category, info]) => ({
    category,
    count: info.count,
    firstRepo: info.firstRepo,
  }));
}

/** 所有项目中最新的提交日期（YYYY-MM-DD），无有效日期时返回 null。 */
export function latestCommitDate(items: readonly CatalogItem[]): string | null {
  let latest: string | null = null;
  for (const item of items) {
    const date = formatDate(item.committedAt);
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}
