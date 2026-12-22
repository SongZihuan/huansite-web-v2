/**
 * 依赖输入：#projects（content-generated/projects.json 项目白名单）、#github-stats
 * （content-generated/github.json，构建时抓取的 GitHub 统计）。
 * 目标输出：/projects 使用的开源项目目录 catalog，并重新导出 catalog-utils.ts 的纯函数。
 * 展示顺序就是生成后 projects.json 的数组顺序。
 * 任务边界：只做数据加载与合并，不发请求、不涉及界面状态。客户端组件应从 catalog-utils.ts
 * 引用类型与纯函数，避免将 JSON 数据打进客户端首屏包。
 */
import githubRaw from '#github-stats' with { type: 'json' };
import projectsData from '#projects' with { type: 'json' };
import { buildCatalog, type CatalogItem } from './catalog-utils.ts';
import { type GithubData, parseGithubData } from './github-data.ts';

export {
  buildCatalog,
  type CatalogCategorySummary,
  type CatalogFilter,
  type CatalogItem,
  type CatalogKind,
  catalogCategories,
  catalogLanguages,
  categoryAnchorId,
  filterCatalog,
  formatDate,
  languageSlug,
  latestCommitDate,
  type ProjectEntry,
  projectAnchorId,
  projectItem,
  selectedItem,
} from './catalog-utils.ts';

export const githubData: GithubData = parseGithubData(githubRaw);

export const catalog: readonly CatalogItem[] = buildCatalog({
  owner: projectsData.owner,
  projects: projectsData.projects,
  github: githubData,
});
