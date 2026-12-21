/**
 * 依赖输入：#business（content-generated/business.json，业务与已上线产品）。
 * 目标输出：业务清单类型与只读列表。
 * 任务边界：只读取同步后的业务数据。办公室工位由 businesses.ts 按槽位映射合并。
 */
import data from '#business' with { type: 'json' };

export type BusinessItem = {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly summary?: string;
  readonly url: string;
  readonly status: string;
  readonly tags: readonly string[];
  readonly featured?: boolean;
  readonly note?: string;
  readonly pricing?: string;
};

export const businessCatalog: readonly BusinessItem[] =
  data.businesses as readonly BusinessItem[];

export function businessItemById(id: string): BusinessItem | undefined {
  return businessCatalog.find((item) => item.id === id);
}
