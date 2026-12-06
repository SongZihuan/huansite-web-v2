/**
 * 依赖输入：按日期的贡献计数（来自 github-data 的 Contributions）。
 * 目标输出：热力图按周排列的数据（周日到周六，缺的天为 null）和 0 到 4 的色阶。
 * 任务边界：只做日期分组与分级计算，不涉及界面和文案。日期按 UTC 解析。
 */
import type { ContributionDay } from './github-data.ts';

export type HeatSlot = {
  readonly key: string;
  readonly day: ContributionDay | null;
};

export type ContributionWeek = {
  readonly key: string;
  readonly slots: readonly HeatSlot[];
};

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

function emptyWeek(key: string): HeatSlot[] {
  return Array.from({ length: 7 }, (_, slot) => ({
    key: `${key}:${slot}`,
    day: null,
  }));
}

export function contributionWeeks(
  days: readonly ContributionDay[],
): ContributionWeek[] {
  const weeks: { key: string; slots: HeatSlot[] }[] = [];
  let current: { key: string; slots: HeatSlot[] } | null = null;
  for (const day of days) {
    const slot = weekday(day.date);
    if (!current || slot === 0) {
      current = { key: day.date, slots: emptyWeek(day.date) };
      weeks.push(current);
    }
    current.slots[slot] = { key: day.date, day };
  }
  return weeks;
}

/** 按与最大值之比的平方根分四档，少数高峰日不会把其余天都压成最浅色。 */
export function heatLevel(count: number, max: number): HeatLevel {
  if (count <= 0 || max <= 0) return 0;
  const level = Math.ceil(Math.sqrt(Math.min(count, max) / max) * 4);
  return Math.min(4, Math.max(1, level)) as HeatLevel;
}

export function maxCount(days: readonly ContributionDay[]): number {
  return days.reduce((max, day) => Math.max(max, day.count), 0);
}
