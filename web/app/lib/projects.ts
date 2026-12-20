/**
 * 依赖输入：#projects（web/data/.generated/projects.json，开源项目清单）。
 * 目标输出：仓库 owner、项目列表（含 featured）、按 repo 查找，以及项目电脑屏幕用的前若干项名称。
 * 任务边界：只读取同步后的项目白名单。目录合并仍由 catalog.ts 负责。
 */
import data from '#projects' with { type: 'json' };

export type Project = {
  readonly repo: string;
  readonly name: string;
  readonly summary: string;
  readonly category: string;
  readonly language: string;
  readonly featured: boolean;
};

export const projectOwner: string = data.owner;

export const projects: readonly Project[] = data.projects as readonly Project[];

export function findProject(repo: string): Project | undefined {
  return projects.find((item) => item.repo === repo);
}

export const featuredProjects: readonly Project[] = projects.filter(
  (item) => item.featured,
);

/** 3D 项目电脑预览屏最多展示的条目数。 */
export const PROJECTS_SCREEN_ROW_LIMIT = 4;

/** 取项目清单前若干项的展示名。清单为空时返回空数组。 */
export function projectsScreenLabels(
  items: readonly Pick<Project, 'name' | 'repo'>[] = projects,
  limit: number = PROJECTS_SCREEN_ROW_LIMIT,
): readonly string[] {
  if (limit <= 0) return [];
  return items.slice(0, limit).map((item) => item.name.trim() || item.repo);
}
