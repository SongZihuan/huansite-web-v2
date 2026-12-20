/**
 * 依赖输入：带空行分段的纯文本。
 * 目标输出：去掉首尾空白后的段落列表。
 * 任务边界：纯文本拆分，不读数据文件、不渲染界面。
 */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}
