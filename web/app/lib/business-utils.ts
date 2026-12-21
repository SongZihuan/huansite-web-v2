/**
 * 依赖输入：业务 id、标签名与带 tags 的业务条目（均由调用方传入，不直接读 JSON）。
 * 目标输出：业务锚点、标签锚点与按标签汇总的纯函数。
 * 任务边界：纯逻辑模块，零数据文件依赖，可安全被客户端组件引用而不引入 JSON 数据。
 */

export function businessAnchorId(id: string): string {
  return `b-${id}`;
}

export function businessTagAnchorId(tag: string): string {
  return `tag-${tag}`;
}

export type BusinessTagSummary = {
  readonly tag: string;
  readonly count: number;
  readonly firstId: string;
};

/** 按标签首次出现的顺序汇总数量与该标签下第一项业务。 */
export function businessTagSummaries(
  items: readonly {
    readonly id: string;
    readonly tags: readonly string[];
  }[],
): readonly BusinessTagSummary[] {
  const summaries: BusinessTagSummary[] = [];
  const indexByTag = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) {
      const existing = indexByTag.get(tag);
      if (existing === undefined) {
        indexByTag.set(tag, summaries.length);
        summaries.push({ tag, count: 1, firstId: item.id });
        continue;
      }
      const current = summaries[existing];
      if (!current) continue;
      summaries[existing] = { ...current, count: current.count + 1 };
    }
  }
  return summaries;
}
