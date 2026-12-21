/**
 * 依赖输入：业务的 tagline 与 description。
 * 目标输出：页面上应展示的口号，以及仅在与口号不同时才给出的简介。
 * 任务边界：纯文案去重，不读业务清单、不渲染。
 */

export type BusinessVisibleCopy = {
  readonly lead: string;
  readonly detail?: string;
};

/** description 为空或与 tagline 相同时只保留一遍口号。 */
export function businessVisibleCopy(
  tagline: string,
  description: string,
): BusinessVisibleCopy {
  const lead = tagline.trim();
  const detail = description.trim();
  if (detail.length === 0 || detail === lead) return { lead };
  return { lead, detail };
}
