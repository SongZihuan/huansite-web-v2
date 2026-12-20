/**
 * 依赖输入：#x-stats（web/data/.generated/x.json，同步后的 X 粉丝快照）。
 * 目标输出：校验后的 X 粉丝信息，数据不对时为 null。
 * 任务边界：只读取和校验静态数据，不抓取 X。
 */
import data from '#x-stats' with { type: 'json' };

export type XFollowers = {
  readonly handle: string;
  readonly followers: number;
  readonly asOf: string;
};

export function parseXFollowers(value: unknown): XFollowers | null {
  if (!value || typeof value !== 'object') return null;
  const { handle, followers, asOf } = value as Record<string, unknown>;
  if (typeof handle !== 'string' || !handle) return null;
  if (
    typeof followers !== 'number' ||
    !Number.isInteger(followers) ||
    followers < 0
  ) {
    return null;
  }
  if (typeof asOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    return null;
  }
  return { handle, followers, asOf };
}

export const xFollowers: XFollowers | null = parseXFollowers(data);
