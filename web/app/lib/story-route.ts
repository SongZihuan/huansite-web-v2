/**
 * 依赖输入：浏览器地址的 pathname 与已知文章 slug 集合（由 story 布局 loader 传入）。
 * 目标输出：3D 单页体验（/office 前缀下）里 URL 与 3D 场景阶段的双向映射，
 *   以及「站内链接是否留在 3D 体验内」的判断。
 * 任务边界：纯函数，不读 history、不操作 DOM、不直接导入文章数据。
 *
 * /office                → desk（深夜工位）
 * /office/floor          → office（开放式办公室）
 * /office/chat           → chat（前台接待员小码）
 * /office/writing/:slug  → chat（在前台旁打开文章）
 * /office/projects       → projects（项目电脑）
 * /en/office 及其子路径与上表同一套阶段，只是带英文前缀。
 */
import type { StoryStage } from './story-discoverables.ts';

const STAGE_PATH: Readonly<Record<StoryStage, string>> = {
  desk: '/office',
  office: '/office/floor',
  chat: '/office/chat',
  projects: '/office/projects',
};

export function pathForStage(
  stage: StoryStage,
  currentPath = '/office',
): string {
  return withOfficeLocale(STAGE_PATH[stage], currentPath);
}

/** 当前若在 /en/office 下，把中文办公室路径换成对应英文路径。 */
export function withOfficeLocale(zhPath: string, currentPath: string): string {
  const path = trimSlash(currentPath);
  if (path !== '/en/office' && !path.startsWith('/en/office/')) return zhPath;
  return zhPath === '/' ? '/en' : `/en${zhPath}`;
}

/** 去掉末尾斜杠（预渲染时地址可能带尾斜杠）。 */
export function trimSlash(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/** 3D 体验内的文章 slug；不是 /office/writing/<slug> 形式时为 null。 */
export function writingSlug(pathname: string): string | null {
  const match = /^\/(?:en\/)?office\/writing\/([^/]+)$/.exec(
    trimSlash(pathname),
  );
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/** 3D 体验内的路径返回对应阶段；其他路径（含官网页面和未知文章）返回 null。 */
export function stageForPath(
  pathname: string,
  knownPostSlugs?: ReadonlySet<string>,
): StoryStage | null {
  const raw = trimSlash(pathname);
  const path =
    raw === '/en/office' || raw.startsWith('/en/office/') ? raw.slice(3) : raw;
  for (const [stage, stagePath] of Object.entries(STAGE_PATH)) {
    if (stagePath === path) return stage as StoryStage;
  }
  const slug = writingSlug(path);
  if (slug !== null && knownPostSlugs?.has(slug)) return 'chat';
  return null;
}
