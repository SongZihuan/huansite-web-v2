/**
 * 依赖输入：访客本地时间（小时 0–24，支持浮点或外部覆盖）。
 * 目标输出：时间归一化与黎明/白天/黄昏/夜晚时段分类。
 * 任务边界：不含光照颜色关键帧插值表，供 3D 壳层轻量计算 data-time-phase。
 */
export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export function normalizeHours(hours: number): number {
  if (!Number.isFinite(hours)) return 12;
  return ((hours % 24) + 24) % 24;
}

export function currentLocalHours(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60;
}

export function classifyTimeOfDay(hours: number): TimeOfDayPhase {
  const h = normalizeHours(hours);
  if (h >= 5.5 && h < 7.5) return 'dawn';
  if (h >= 7.5 && h < 17) return 'day';
  if (h >= 17 && h < 19.5) return 'dusk';
  return 'night';
}
