/**
 * 依赖输入：按日期的贡献计数（来自 github-data 的 Contributions）。
 * 目标输出：热力图按周排列的数据（周日到周六，缺的天为 null）、最近若干周切片、月度范围标签和 0 到 4 的色阶。
 * 任务边界：只做日期分组与分级计算，不涉及界面和文案。日期按 UTC 解析。
 */
import type { ContributionDay, Contributions } from './github-data.ts';

export type HeatSlot = {
  readonly key: string;
  readonly day: ContributionDay | null;
};

export type ContributionWeek = {
  readonly key: string;
  readonly slots: readonly HeatSlot[];
};

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export type HeatmapCell = {
  readonly key: string;
  readonly level: HeatLevel | null;
};

export type ContributionHeatmap = {
  readonly weeks: number;
  readonly cells: readonly HeatmapCell[];
  readonly rangeLabel: string;
  readonly windowTotal: number;
};

/** 首页副屏与静态封面热力图展示的周数（约半年）。 */
export const RECENT_HEAT_WEEKS = 26;

/** 官网首页右栏热力图展示的周数（约 3 个月，在 220px 宽内每格约 12px 清晰可辨）。 */
export const HOME_HEAT_WEEKS = 13;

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

/** 生成精简热力图数据供静态预渲染下发：按列展开的格子色阶、日期范围和窗口内总贡献数。 */
export function buildContributionHeatmap(
  contributions: Contributions | null,
  maxWeeks: number,
): ContributionHeatmap | null {
  if (!contributions || contributions.days.length === 0 || maxWeeks <= 0) {
    return null;
  }
  const weeks = recentContributionWeeks(contributions.days, maxWeeks);
  if (weeks.length === 0) return null;
  const max = maxCountInWeeks(weeks);
  const cells: HeatmapCell[] = [];
  let windowTotal = 0;
  for (const week of weeks) {
    for (const slot of week.slots) {
      if (!slot.day) {
        cells.push({ key: slot.key, level: null });
      } else {
        windowTotal += slot.day.count;
        cells.push({
          key: slot.key,
          level: heatLevel(slot.day.count, max),
        });
      }
    }
  }
  return {
    weeks: weeks.length,
    cells,
    rangeLabel: weekRangeLabel(weeks),
    windowTotal,
  };
}
