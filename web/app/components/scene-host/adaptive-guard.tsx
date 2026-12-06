/**
 * 依赖输入：当前性能档位 tier、软件渲染标志 majorCaveat 与档位更新回调。
 * 目标输出：在 R3F 帧循环内持续采样帧耗时并在慢设备上逐级降级的守卫组件。
 * 任务边界：仅由懒加载的 3D Canvas 内部引用，不在 scene-host/index.ts 暴露。
 */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
  evaluatePerformanceTier,
  type PerformanceTier,
  WINDOW_SIZE,
} from '#/lib/scene-performance.ts';

type GuardStats = {
  lastTs: number;
  sumMs: number;
  count: number;
  settled: number;
  cleanWindows: number;
};

function recordInterval(stats: GuardStats, now: number): void {
  if (stats.lastTs > 0) {
    const interval = now - stats.lastTs;
    if (interval > 0 && interval < 1000) {
      stats.sumMs += interval;
      stats.count += 1;
    }
  }
  stats.lastTs = now;
}

function stepGuard(
  stats: GuardStats,
  tier: PerformanceTier,
  majorCaveat: boolean,
): PerformanceTier {
  stats.settled += 1;
  recordInterval(stats, performance.now());
  const avgFrameMs = stats.count > 0 ? stats.sumMs / stats.count : 0;
  const next = evaluatePerformanceTier(tier, {
    avgFrameMs,
    sampleCount: stats.count,
    settledFrames: stats.settled,
    majorCaveat,
  });
  if (next !== tier) {
    stats.sumMs = 0;
    stats.count = 0;
    return next;
  }
  if (stats.count >= WINDOW_SIZE) {
    stats.sumMs = 0;
    stats.count = 0;
    stats.cleanWindows += 1;
  }
  return tier;
}

export function AdaptiveFrameGuard(props: {
  tier: PerformanceTier;
  majorCaveat: boolean;
  onTierChange: (next: PerformanceTier) => void;
}) {
  const statsRef = useRef<GuardStats>({
    lastTs: 0,
    sumMs: 0,
    count: 0,
    settled: 0,
    cleanWindows: 0,
  });

  useFrame(() => {
    if (props.tier === 'demand') return;
    const stats = statsRef.current;
    if (!props.majorCaveat && stats.cleanWindows >= 3) return;
    const next = stepGuard(stats, props.tier, props.majorCaveat);
    if (next !== props.tier) props.onTierChange(next);
  });

  return null;
}
