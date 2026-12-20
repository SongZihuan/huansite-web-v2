// 构建前抓取 GitHub 数据，写入 web/data/generated/github.json。
// 由 node 直接执行。token 只从环境变量 GITHUB_TOKEN 读取，不打印。
// 抓取失败时回退到缓存、种子快照或空状态，任何情况下退出码都是 0。
// 加 --snapshot 时用本次解析结果覆盖种子快照。失败的部分沿用上一次的数据。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolveContentDir, syncContent } from './build/content-sync.ts';
import {
  loadPrevious,
  parseWhitelist,
  readJsonFile,
  resolveGithubData,
  warningLine,
  writeGithubData,
} from './build/github-data.ts';

const dataPath = (name: string) =>
  fileURLToPath(new URL(`../data/${name}`, import.meta.url));

const generatedPath = dataPath('generated/github.json');
const snapshotPath = dataPath('github-snapshot.json');
const generatedProjects = fileURLToPath(
  new URL('../../content-generated/projects.json', import.meta.url),
);

function ensureGeneratedProjects(): string {
  if (!existsSync(generatedProjects) && process.env.HUANSITE_CONTENT_DIR) {
    syncContent({
      webRoot: fileURLToPath(new URL('..', import.meta.url)),
      contentDir: resolveContentDir(process.env, []),
    });
  }
  return generatedProjects;
}

async function main(): Promise<void> {
  const generatedProjects = ensureGeneratedProjects();
  const whitelist = parseWhitelist(
    existsSync(generatedProjects) ? readJsonFile(generatedProjects) : null,
  );
  const previous = loadPrevious([generatedPath, snapshotPath]);
  if (!whitelist) {
    console.warn('[data] 项目白名单无效，使用上一次的数据');
    writeGithubData(generatedPath, previous);
    return;
  }
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;
  const result = await resolveGithubData({
    whitelist,
    token,
    previous,
    fetchImpl: fetch,
  });
  writeGithubData(generatedPath, result.data);
  const warning = warningLine(result.failures);
  if (warning) console.warn(warning);
  const days = result.data.contributions?.days.length ?? 0;
  const repos = Object.keys(result.data.repos).length;
  console.log(`[data] 已写入贡献日历 ${days} 天、仓库 ${repos} 个`);
  if (process.argv.includes('--snapshot')) {
    writeGithubData(snapshotPath, result.data);
    if (result.complete) {
      console.log('[data] 已更新种子快照');
    } else {
      console.warn(
        '[data] 抓取不完整，种子快照已写入目前拿到的数据（失败的部分沿用上一次）',
      );
    }
  }
}

try {
  await main();
} catch {
  // 不改动已有文件：前端构建会读上一次的生成物，没有时读种子快照。
  console.warn('[data] 生成 GitHub 数据时出错，沿用上一次的数据');
}
process.exitCode = 0;
