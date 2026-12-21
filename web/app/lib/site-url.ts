/**
 * 依赖输入：@huansite/config 的 site.url（默认基准地址）；构建期环境变量 SITE_URL、SITE_NOINDEX。
 *   Node 直接执行的构建与审计脚本从 process.env 读取；Vite 打进预渲染与浏览器包的代码读
 *   vite.config.ts 用 define 注入的 __SITE_URL__、__SITE_NOINDEX__（同一次构建只解析一次，
 *   预渲染 HTML 与客户端水合拿到同一份值）。
 * 目标输出：站点基准地址 siteUrl（无尾斜杠的 http/https origin）、是否全站禁止收录
 *   siteNoindex，以及两者的纯解析函数。
 * 任务边界：只解析与校验，不拼页面地址（canonical 等在 site-meta.ts）。SITE_URL 不合法时抛出
 *   中文错误让构建失败。统计的生产域名判断不读这里（见 analytics.ts）。
 */
import config from '@huansite/config' with { type: 'json' };

declare const __SITE_URL__: string | undefined;
declare const __SITE_NOINDEX__: boolean | undefined;

type BuildEnvName = 'SITE_URL' | 'SITE_NOINDEX';

/**
 * 读取构建期环境变量。浏览器里没有 process，返回 undefined。
 * 空串与只有空白视为没设置（工作流里未定义的变量会展开成空串）。
 */
export function buildEnv(name: BuildEnvName): string | undefined {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const value = env?.[name]?.trim();
  return value ? value : undefined;
}

/**
 * 解析站点基准地址：没传或空串时用 fallback；去掉一个末尾斜杠；
 * 只接受 http:// 或 https:// 的 origin（不含用户名、路径、查询和锚点，主机名小写）。
 */
export function parseSiteUrl(
  raw: string | undefined,
  fallback: string,
): string {
  const trimmed = raw?.trim();
  const source = trimmed ? 'SITE_URL' : 'config/config.json 的 site.url';
  const value = (trimmed || fallback).replace(/\/$/, '');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      `${source}「${value}」不是合法地址，应形如 https://example.com`,
    );
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`${source}「${value}」只能用 http:// 或 https://`);
  }
  if (url.origin !== value) {
    throw new Error(
      `${source}「${value}」只能是站点根地址（协议加小写主机名，可带端口），不能带路径、查询、锚点或用户名，应为 ${url.origin}`,
    );
  }
  return value;
}

/** 解析是否全站禁止收录：只有 1 或 true（不区分大小写）算开启。 */
export function parseSiteNoindex(raw: string | undefined): boolean {
  const value = raw?.trim().toLowerCase();
  return value === '1' || value === 'true';
}

/** 站点基准地址，canonical、OG、JSON-LD、sitemap、llms.txt 与 robots.txt 都从这里拼。 */
export const siteUrl: string =
  typeof __SITE_URL__ === 'string'
    ? __SITE_URL__
    : parseSiteUrl(buildEnv('SITE_URL'), config.site.url);

/** 预览构建为 true：所有页面 robots 为 noindex，robots.txt 禁止抓取。 */
export const siteNoindex: boolean =
  typeof __SITE_NOINDEX__ === 'boolean'
    ? __SITE_NOINDEX__
    : parseSiteNoindex(buildEnv('SITE_NOINDEX'));
