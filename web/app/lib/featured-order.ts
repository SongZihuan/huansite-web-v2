/**
 * 依赖输入：带可选 featured 标记的列表。
 * 目标输出：featured 为 true 的条目稳定排在前面，两组内部都保持原有顺序。
 * 任务边界：纯函数，不导入内容数据。
 */
export function featuredFirst<T extends { readonly featured?: boolean }>(
  items: readonly T[],
): T[] {
  return [
    ...items.filter((item) => item.featured === true),
    ...items.filter((item) => item.featured !== true),
  ];
}
