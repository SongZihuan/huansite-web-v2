// 构建前抓取 GitHub 数据（贡献日历、项目仓库统计与总 Stars），写入
// web/data/generated/github.json。
// 由 node 直接执行。token 只从环境变量 GITHUB_TOKEN 读取，不打印。
// 抓取失败时回退到缓存或空状态，任何情况下退出码都是 0。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolveContentDir, syncContent } from '@huansite/content/content-sync';
import {
  emptyGithubData,
  type GithubData,
  hasGithubData,
} from '../app/lib/github-data.ts';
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
const generatedProjects = fileURLToPath(
  new URL('../../content-generated/projects.json', import.meta.url),
);
const generatedDir = fileURLToPath(
  new URL('../../content-generated', import.meta.url),
);
// 上一次写入的构建生效数据。全新检出时没有缓存，回退到空状态。
const contentGithub = fileURLToPath(
  new URL('../../content-generated/github.json', import.meta.url),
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

function previousGithubData(): GithubData {
  return loadPrevious([generatedPath, contentGithub]);
}

async function main(): Promise<void> {
  const generatedProjects = ensureGeneratedProjects();
  const whitelist = parseWhitelist(
    existsSync(generatedProjects) ? readJsonFile(generatedProjects) : null,
  );
  const previous = previousGithubData();
  if (!whitelist) {
    console.warn('[data] 项目白名单无效，使用上一次的数据');
    writeGithubData(generatedPath, previous);
    publishForBuild(previous);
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
  publishForBuild(result.data);
  const warning = warningLine(result.failures);
  if (warning) console.warn(warning);
  const days = result.data.contributions?.days.length ?? 0;
  const repos = Object.keys(result.data.repos).length;
  console.log(`[data] 已写入贡献日历 ${days} 天、仓库 ${repos} 个`);
}

/**
 * 构建时的生效数据：站点通过 #github-stats 读取 content-generated/github.json。
 * 内容同步会先写出空结构；这里用构建时抓到的数据（失败的部分已回退）覆盖它。
 * 内容生成目录还不存在时不写，避免掩盖同步错误。
 */
function publishForBuild(data: GithubData): void {
  if (!existsSync(generatedDir)) return;
  writeGithubData(contentGithub, data);
}

function writeFallback(): void {
  const previous = previousGithubData();
  const data = hasGithubData(previous) ? previous : emptyGithubData;
  if (!existsSync(generatedPath)) writeGithubData(generatedPath, data);
  if (existsSync(generatedDir) && !existsSync(contentGithub)) {
    writeGithubData(contentGithub, data);
  }
}

try {
  await main();
} catch {
  // 沿用上一次的生成物；都没有时写入空结构，保证构建能读到合法文件。
  console.warn('[data] 生成 GitHub 数据时出错，沿用上一次的数据');
  try {
    writeFallback();
  } catch {
    // 回退写入失败时仍以 0 退出。
  }
}
process.exitCode = 0;
