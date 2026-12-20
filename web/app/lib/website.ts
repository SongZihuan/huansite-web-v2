/**
 * 依赖输入：#website（web/data/.generated/website.json，按域名索引的站点数据）。
 * 目标输出：版权署名、起始年份与备案号。结束年份由构建时按当前年份生成。
 * 任务边界：只读取同步后的站点数据，不渲染页脚。
 */
import data from '#website' with { type: 'json' };

export type WebsiteSite = {
  readonly copyright: { readonly name: string; readonly startYear: number };
  readonly filing: {
    readonly icp: { readonly number: string; readonly url: string };
    readonly publicSecurity: { readonly number: string; readonly url: string };
  };
};

export const websites: Readonly<Record<string, WebsiteSite>> = data as Readonly<
  Record<string, WebsiteSite>
>;

export function websiteByDomain(domain: string): WebsiteSite | undefined {
  return websites[domain];
}
