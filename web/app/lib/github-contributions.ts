/**
 * 依赖输入：#github-data（Vite 打包期由插件裁剪为仅含 contributions，不含仓库统计）。
 * 目标输出：供懒加载 3D 场景（工位副屏热力图与办公室贡献墙）使用的近一年 GitHub 贡献日历。
 * 任务边界：仅由懒加载的 StoryCanvas 引用，不进入任何页面的首屏主包。
 */
import githubRaw from '#github-data' with { type: 'json' };
import { type Contributions, parseGithubData } from './github-data.ts';

export const githubContributions: Contributions | null =
  parseGithubData(githubRaw).contributions;
