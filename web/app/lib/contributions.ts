/**
 * 依赖输入：按日期的贡献计数（来自 github-data 的 Contributions）。
 * 目标输出：热力图按周排列的数据（周日到周六，缺的天为 null）、最近若干周切片、月度范围标签和 0 到 4 的色阶。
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

/** 首页副屏与静态封面热力图展示的周数（约半年）。 */
export const RECENT_HEAT_WEEKS = 26;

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

/** 取最近 maxWeeks 周的按周分组结果；maxWeeks 小于等于 0 时返回空数组。 */
export function recentContributionWeeks(
  days: readonly ContributionDay[],
  maxWeeks: number,
): ContributionWeek[] {
  if (maxWeeks <= 0) return [];
  const all = contributionWeeks(days);
  return all.length > maxWeeks ? all.slice(-maxWeeks) : all;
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

/** 从一组周数据里取出最大单日贡献数，供局部窗口计算色阶。 */
export function maxCountInWeeks(weeks: readonly ContributionWeek[]): number {
  let max = 0;
  for (const week of weeks) {
    for (const slot of week.slots) {
      if (slot.day && slot.day.count > max) max = slot.day.count;
    }
  }
  return max;
}

/** 返回一组周数据起止日期对应的 YYYY/MM 范围标签；无有效日期时返回空串。 */
export function weekRangeLabel(weeks: readonly ContributionWeek[]): string {
  const dates = weeks
    .flatMap((week) => week.slots)
    .map((slot) => slot.day?.date)
    .filter((date): date is string => typeof date === 'string');
  const first = dates[0];
  const last = dates.at(-1);
  if (!first || !last) return '';
  const startMonth = first.slice(0, 7).replace('-', '/');
  const endMonth = last.slice(0, 7).replace('-', '/');
  return startMonth === endMonth ? startMonth : `${startMonth} — ${endMonth}`;
}
