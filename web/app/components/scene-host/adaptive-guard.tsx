/**
 * 依赖输入：场景活跃状态 active、当前性能档位 tier、软件渲染标志 majorCaveat 与档位回调。
 * 目标输出：跳过预热帧、按窗口中位数与连续慢窗口降级、且在隐藏/暂停恢复时重置统计的守卫组件。
 * 任务边界：仅由懒加载的 3D Canvas 内部引用，不在 scene-host/index.ts 暴露。
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import {
  createPerformanceTracker,
  type PerformanceTier,
  resetPerformanceTracker,
  stepPerformanceTracker,
} from '#/lib/scene-performance.ts';

export function AdaptiveFrameGuard(props: {
  active: boolean;
  tier: PerformanceTier;
  majorCaveat: boolean;
  onTierChange: (next: PerformanceTier) => void;
}) {
  const trackerRef = useRef(createPerformanceTracker());
  const prevActiveRef = useRef(props.active);

  useEffect(() => {
    if (prevActiveRef.current === props.active) return;
    prevActiveRef.current = props.active;
    resetPerformanceTracker(trackerRef.current);
  }, [props.active]);

  useEffect(() => {
    const onVisibility = () => {
      resetPerformanceTracker(trackerRef.current);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useFrame(() => {
    if (!props.active || props.tier === 'demand') return;
    const tracker = trackerRef.current;
    const now = performance.now();
    const interval = tracker.lastTs > 0 ? now - tracker.lastTs : 0;
    tracker.lastTs = now;

    const next = stepPerformanceTracker(
      tracker,
      props.tier,
      interval,
      props.majorCaveat,
    );
    if (next !== props.tier) props.onTierChange(next);
  });

  return null;
}
