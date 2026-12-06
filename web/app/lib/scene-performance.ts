/**
 * 依赖输入：帧时间样本、硬件渲染能力判断与性能档位状态。
 * 目标输出：三档自适应性能状态机（full / reduced / demand）与纯函数决策逻辑。
 * 任务边界：只做无状态数值判断与档位切换计算，不依赖 React 或 Three.js。
 */

export type PerformanceTier = 'full' | 'reduced' | 'demand';

export type FrameSample = {
  readonly avgFrameMs: number;
  readonly sampleCount: number;
  readonly settledFrames: number;
  readonly majorCaveat: boolean;
};

export const SLOW_FRAME_MS = 36;
export const WINDOW_SIZE = 10;
export const CAVEAT_SETTLE_FRAMES = 3;

export function initialPerformanceTier(majorCaveat: boolean): PerformanceTier {
  return majorCaveat ? 'reduced' : 'full';
}

export function evaluatePerformanceTier(
  current: PerformanceTier,
  sample: FrameSample,
): PerformanceTier {
  if (current === 'demand') return 'demand';
  if (sample.majorCaveat && sample.settledFrames >= CAVEAT_SETTLE_FRAMES) {
    return 'demand';
  }
  if (sample.sampleCount < WINDOW_SIZE) return current;
  if (sample.avgFrameMs <= SLOW_FRAME_MS) return current;
  return current === 'full' ? 'reduced' : 'demand';
}

export function tierDpr(tier: PerformanceTier): [number, number] | number {
  return tier === 'full' ? [1, 2] : 1;
}

export function tierUseSoftShadows(tier: PerformanceTier): boolean {
  return tier === 'full';
}
