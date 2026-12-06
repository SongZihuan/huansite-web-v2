/**
 * 依赖输入：浏览器运行环境（WebGL 能力、prefers-reduced-motion、滚动距离）。
 * 目标输出：3D 降级判断函数与滚动进度归一化纯函数。
 * 任务边界：封装无状态环境判断与数值计算，不持有 React 组件树或 Three.js 实例。
 */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function heroCollapseProgress(
  scrollY: number,
  viewportHeight: number,
  headerHeight: number,
): number {
  const travel = viewportHeight - headerHeight;
  if (travel <= 0) return 1;
  return clamp01(scrollY / travel);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    if (gl2) return true;
    const gl = canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
