/**
 * 依赖输入：帧时间间隔样本、硬件渲染能力判断与性能档位状态。
 * 目标输出：带预热跳过、中位数抗毛刺、连续慢窗口确认与暂停重置的三档自适应状态机。
 * 任务边界：纯数值与状态迁移逻辑，不依赖 React、DOM 或 Three.js。
 */

export type PerformanceTier = 'full' | 'reduced' | 'demand';

export type PerformanceTracker = {
  lastTs: number;
  settledFrames: number;
  warmupRemaining: number;
  slowStreak: number;
  window: number[];
};

export const WARMUP_FRAMES = 6;
export const WINDOW_SIZE = 10;
export const SLOW_FRAME_MS = 36;
export const SLOW_WINDOWS_REQUIRED = 2;
export const CAVEAT_SETTLE_FRAMES = 3;
export const SOFTWARE_DPR = 0.75;

export function initialPerformanceTier(majorCaveat: boolean): PerformanceTier {
  return majorCaveat ? 'reduced' : 'full';
}

// 软件渲染直接按需单帧起步，低档硬件设备从 reduced 起步，避免首屏多帧空转。
export function initialCanvasTier(
  majorCaveat: boolean,
  lowEnd = false,
): PerformanceTier {
  if (majorCaveat) return 'demand';
  return lowEnd ? 'reduced' : 'full';
}

export function createPerformanceTracker(): PerformanceTracker {
  return {
    lastTs: 0,
    settledFrames: 0,
    warmupRemaining: WARMUP_FRAMES,
    slowStreak: 0,
    window: [],
  };
}

export function resetPerformanceTracker(tracker: PerformanceTracker): void {
  tracker.lastTs = 0;
  tracker.warmupRemaining = WARMUP_FRAMES;
  tracker.slowStreak = 0;
  tracker.window.length = 0;
}

export function medianFrameMs(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  const left = sorted[mid - 1] ?? 0;
  const right = sorted[mid] ?? 0;
  return (left + right) / 2;
}

export function stepPerformanceTracker(
  tracker: PerformanceTracker,
  tier: PerformanceTier,
  intervalMs: number,
  majorCaveat: boolean,
): PerformanceTier {
  if (tier === 'demand') return 'demand';
  tracker.settledFrames += 1;
  if (majorCaveat) {
    return tracker.settledFrames >= CAVEAT_SETTLE_FRAMES ? 'demand' : tier;
  }
  if (tracker.warmupRemaining > 0) {
    tracker.warmupRemaining -= 1;
    return tier;
  }
  if (intervalMs > 0 && intervalMs < 1000) {
    tracker.window.push(intervalMs);
  }
  if (tracker.window.length < WINDOW_SIZE) return tier;
  return evaluateWindow(tracker, tier);
}

function evaluateWindow(
  tracker: PerformanceTracker,
  tier: PerformanceTier,
): PerformanceTier {
  const med = medianFrameMs(tracker.window);
  tracker.window.length = 0;
  if (med <= SLOW_FRAME_MS) {
    tracker.slowStreak = 0;
    return tier;
  }
  tracker.slowStreak += 1;
  if (tracker.slowStreak < SLOW_WINDOWS_REQUIRED) return tier;
  tracker.slowStreak = 0;
  tracker.warmupRemaining = 2;
  return tier === 'full' ? 'reduced' : 'demand';
}

export function tierDpr(
  tier: PerformanceTier,
  majorCaveat = false,
): [number, number] | number {
  if (majorCaveat) return SOFTWARE_DPR;
  return tier === 'full' ? [1, 2] : 1;
}

export function tierUseSoftShadows(tier: PerformanceTier): boolean {
  return tier === 'full';
}
