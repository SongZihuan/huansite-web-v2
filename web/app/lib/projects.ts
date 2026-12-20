/**
 * 依赖输入：#projects（web/data/.generated/projects.json，开源项目清单）。
 * 目标输出：仓库 owner、项目列表（含 featured）与按 repo 查找。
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
