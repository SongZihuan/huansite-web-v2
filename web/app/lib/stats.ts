/**
 * 依赖输入：#github-stats 与 #x-stats（web/data/.generated/github.json、x.json）。
 * 目标输出：GitHub 统计快照与 X 粉丝快照。
 * 任务边界：只读取同步后的统计。官网首页热图与粉丝数走这里；办公室遥测仍走 github-data.ts 与 social.ts。
 */
import githubData from '#github-stats' with { type: 'json' };
import xData from '#x-stats' with { type: 'json' };
import { type GithubData, parseGithubData } from './github-data.ts';

export type XStats = {
  readonly handle: string;
  readonly followers: number;
  readonly asOf: string;
};

export const githubStats: GithubData = parseGithubData(githubData);

export const xStats: XStats = xData as XStats;
