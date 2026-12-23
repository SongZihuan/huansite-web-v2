/**
 * 依赖输入：价值观条目的 title 与 detail。
 * 目标输出：标题展示文本，以及是否应单独渲染 detail。
 * 任务边界：只做展示判断，不读数据文件。
 */
export function displayValueTitle(
  title: string,
  locale: 'zh' | 'en' = 'zh',
): string {
  if (locale === 'en') return title;
  return title.endsWith('。') ? title : `${title}。`;
}

function bareText(value: string): string {
  return value.trim().replace(/。$/, '');
}

/** detail 为空，或去掉句号后与 title 相同时，不再重复输出。 */
export function shouldShowValueDetail(title: string, detail: string): boolean {
  const trimmed = detail.trim();
  if (!trimmed) return false;
  return bareText(trimmed) !== bareText(title);
}
