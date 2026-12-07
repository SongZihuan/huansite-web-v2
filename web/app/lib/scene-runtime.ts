/**
 * 依赖输入：浏览器运行环境（WebGL 能力、性能告警、prefers-reduced-motion、滚动距离）。
 * 目标输出：3D 降级判断、软件渲染探测、低档设备判断与滚动进度归一化纯函数。
 * 任务边界：封装无状态环境判断与数值计算，不持有 React 组件树或 Three.js 实例。
 */

export type WebGLCapability = {
  readonly supported: boolean;
  readonly majorCaveat: boolean;
};

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function heroCollapseProgress(
  scrollY: number,
  runwayHeight: number,
  headerHeight: number,
): number {
  const travel = runwayHeight - headerHeight;
  if (travel <= 0) return 1;
  return clamp01(scrollY / travel);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|softpipe|mesa offscreen/i;

function isSoftwareContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): boolean {
  const renderer = String(gl.getParameter(gl.RENDERER) ?? '');
  if (SOFTWARE_RENDERER_RE.test(renderer)) return true;
  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  if (!debugExt) return false;
  const unmasked = String(
    gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '',
  );
  return SOFTWARE_RENDERER_RE.test(unmasked);
}

function releaseProbeContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): void {
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}

export function detectWebGLCapability(): WebGLCapability {
  if (typeof document === 'undefined') {
    return { supported: false, majorCaveat: false };
  }
  try {
    const strictCanvas = document.createElement('canvas');
    const strictGl =
      strictCanvas.getContext('webgl2', {
        failIfMajorPerformanceCaveat: true,
      }) ??
      strictCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (strictGl) {
      const caveat = isSoftwareContext(strictGl);
      releaseProbeContext(strictGl);
      return { supported: true, majorCaveat: caveat };
    }
    const fallbackCanvas = document.createElement('canvas');
    const fallbackGl =
      fallbackCanvas.getContext('webgl2') ?? fallbackCanvas.getContext('webgl');
    if (fallbackGl) {
      releaseProbeContext(fallbackGl);
      return { supported: true, majorCaveat: true };
    }
    return { supported: false, majorCaveat: false };
  } catch {
    return { supported: false, majorCaveat: false };
  }
}

export type DeviceProfile = {
  readonly cores?: number;
  readonly memoryGb?: number;
  readonly coarsePointer: boolean;
  readonly shortSide: number;
};

// 少于 4 核、内存不超过 4 GB，或短边不到 500 的触屏，从低档起步。
export function isLowEndDevice(profile: DeviceProfile): boolean {
  if (profile.cores !== undefined && profile.cores < 4) return true;
  if (profile.memoryGb !== undefined && profile.memoryGb <= 4) return true;
  return profile.coarsePointer && profile.shortSide < 500;
}

export function readDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return { coarsePointer: false, shortSide: Number.POSITIVE_INFINITY };
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory,
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    shortSide: Math.min(window.screen.width, window.screen.height),
  };
}

export function detectWebGLSupport(): boolean {
  return detectWebGLCapability().supported;
}
