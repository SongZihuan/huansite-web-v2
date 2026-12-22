/**
 * 依赖输入：#github-stats（content-generated/github.json）。
 * 目标输出：GitHub 统计快照。
 * 任务边界：只读取构建写入的统计。官网首页热图、贡献数与总 Stars 走这里；项目目录与 3D
 * 贡献数据、总 Stars 读同一份 `#github-stats`。
 */
import githubData from '#github-stats' with { type: 'json' };
import { type GithubData, parseGithubData } from './github-data.ts';

export const githubStats: GithubData = parseGithubData(githubData);
