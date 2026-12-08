/**
 * 依赖输入：#github-data（Vite 打包期由插件裁剪为仅含 generatedAt 与 repos，不含贡献日历）。
 * 目标输出：供项目目录 catalog.ts 与 pages.ts 使用的 GitHub 仓库统计与生成时间。
 * 任务边界：只解析仓库统计字段，不加载近一年贡献日历数据。
 */
import githubRaw from '#github-data' with { type: 'json' };
import { type GithubData, parseGithubData } from './github-data.ts';

export const githubRepoData: GithubData = parseGithubData(githubRaw);
