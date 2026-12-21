/**
 * 依赖输入：产品规范地址，以及业务清单里需要导流的产品规范地址。
 * 目标输出：按需补上导流查询参数后的地址。
 * 任务边界：只用 URL 拼接查询参数；已有同名参数时保持原值，不改数据源里的规范 URL。
 *   页脚只给 http(s) 且域名属于导流产品的外链补参；mailto 与站内路径原样返回。
 */
import { businessCatalog } from './business.ts';

const REFERRAL_PARAMS = {
  utm_source: 'song-zh',
  utm_medium: 'referral',
} as const;

const HOME_REFERRAL_IDS = new Set(['app-launch-kit', 'toolbox']);

function referralHosts(): ReadonlySet<string> {
  const hosts = new Set<string>();
  for (const item of businessCatalog) {
    if (!HOME_REFERRAL_IDS.has(item.id)) continue;
    try {
      hosts.add(new URL(item.url).hostname);
    } catch {
      // 清单里的非法地址不参与页脚匹配。
    }
  }
  return hosts;
}

/** 给地址补上缺失的 utm_source / utm_medium，已有同名参数不覆盖。 */
export function withReferralParams(url: string): string {
  const parsed = new URL(url);
  for (const [key, value] of Object.entries(REFERRAL_PARAMS)) {
    if (!parsed.searchParams.has(key)) parsed.searchParams.set(key, value);
  }
  return parsed.toString();
}

/** 首页业务列表里需要导流参数的产品外链。 */
export function homeBusinessUrl(id: string, url: string): string {
  return HOME_REFERRAL_IDS.has(id) ? withReferralParams(url) : url;
}

/** 页脚外链：导流产品按域名补参，其余地址原样返回。 */
export function footerLinkUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return url;
  if (!referralHosts().has(parsed.hostname)) return url;
  return withReferralParams(url);
}
