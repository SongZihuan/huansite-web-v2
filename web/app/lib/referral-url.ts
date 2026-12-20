/**
 * 依赖输入：产品规范地址。
 * 目标输出：按需补上首页导流查询参数后的地址。
 * 任务边界：只用 URL 拼接查询参数；已有同名参数时保持原值，不改数据源里的规范 URL。
 */
const REFERRAL_PARAMS = {
  utm_source: 'song-zh',
  utm_medium: 'referral',
} as const;

const HOME_REFERRAL_IDS = new Set(['app-launch-kit', 'toolbox']);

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
