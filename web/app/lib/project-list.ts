/**
 * 依赖输入：#projects（web/data/projects.json 项目白名单）。
 * 目标输出：不依赖 GitHub 快照的轻量开源项目清单、分类汇总与锚点 ID 计算。
 * 任务边界：供首页左侧项目索引与分类栏使用，避免在首页引入 GitHub 统计与贡献日历数据。
 */
import projectsData from '#projects' with { type: 'json' };

export type ProjectListItem = {
  readonly id: string;
  readonly repo: string;
  readonly name: string;
  readonly description: string;
  readonly category: string;
};

export type ProjectCategorySummary = {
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

export const projectList: readonly ProjectListItem[] =
  projectsData.projects.map((entry) => ({
    id: `${projectsData.owner}/${entry.repo}`,
    repo: entry.repo,
    name: entry.name,
    description: entry.summary.trim(),
    category: entry.category,
  }));

export function summarizeProjectCategories(
  items: readonly Pick<ProjectListItem, 'category' | 'repo'>[],
): ProjectCategorySummary[] {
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

export const projectCategories: readonly ProjectCategorySummary[] =
  summarizeProjectCategories(projectList);
