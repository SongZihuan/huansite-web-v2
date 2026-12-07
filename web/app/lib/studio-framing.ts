/**
 * 依赖输入：视口宽高、每帧的真实时间戳与分幕时长。
 * 目标输出：深夜工位的开场与钻屏计时（分幕时钟、缓动）以及按纵横比自适应的工位机位。
 * 任务边界：纯数值计算，不依赖 React、DOM 或 Three.js。
 */

export const INTRO_DURATION_S = 4.0;
export const PORTAL_DURATION_S = 1.45;

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

/**
 * 开场、钻屏用的分幕计时。按相邻两帧的真实间隔累加：慢帧照常计时，
 * 但单次间隔最多算 MAX_PHASE_GAP_S，标签页隐藏或离开视口造成的停顿不计入。
 */
export const MAX_PHASE_GAP_S = 0.25;

export type PhaseClock = { elapsed: number; last: number | null };

export function createPhaseClock(): PhaseClock {
  return { elapsed: 0, last: null };
}

export function advancePhaseClock(
  clock: PhaseClock,
  nowS: number,
  durationS: number,
): number {
  if (clock.last !== null) {
    const gap = Math.max(0, nowS - clock.last);
    clock.elapsed += Math.min(gap, MAX_PHASE_GAP_S);
  }
  clock.last = nowS;
  return Math.min(1, clock.elapsed / durationS);
}

export type Vec3Tuple = readonly [number, number, number];

export type StudioFraming = {
  readonly studioPos: Vec3Tuple;
  readonly studioLook: Vec3Tuple;
  readonly studioFov: number;
  readonly introStartPos: Vec3Tuple;
  readonly introStartLook: Vec3Tuple;
  readonly introStartFov: number;
  readonly fogNear: number;
  readonly fogFar: number;
};

/** 工位主副屏在机位视线方向上的横向包络（世界坐标）。 */
export const STUDIO_MONITORS_LEFT = -1.24;
export const STUDIO_MONITORS_RIGHT = 0.67;
export const STUDIO_MONITORS_Z = -0.18;

// 工作室机位与视场角自适应：桌面维持电影中景；窄屏竖屏按纵横比外拉并微偏左，
// 确保左侧竖屏遥测显示器（x≈-1.24）与中央主屏（x≈+0.67）都完整落在安全构图内。
export function computeStudioFraming(
  width: number,
  height: number,
): StudioFraming {
  const safeW = Number.isFinite(width) && width > 0 ? width : 1440;
  const safeH = Number.isFinite(height) && height > 0 ? height : 900;
  const aspect = Math.max(0.35, safeW / safeH);

  const narrow = Math.max(0, Math.min(1, (1.15 - aspect) / (1.15 - 0.5)));
  const studioFov = 40 + narrow * 20;
  const halfTanH = Math.tan(((studioFov * Math.PI) / 180) * 0.5) * aspect;

  const studioX = narrow > 0 ? -0.26 * narrow : 0;
  // 主副屏在 z≈-0.18 处从 x=-1.24 到 x=+0.67。按机位自身的横向偏移算出两侧
  // 都要容纳的半宽，任何纵横比都不裁掉副屏；窄屏再留一点边距。
  const margin = 0.06 * narrow;
  const requiredHalfW = Math.max(
    STUDIO_MONITORS_RIGHT + margin - studioX,
    studioX - STUDIO_MONITORS_LEFT + margin,
  );
  const neededZ = STUDIO_MONITORS_Z + requiredHalfW / halfTanH;
  const studioZ = Math.max(1.96, Math.min(4.6, neededZ));
  const extraZ = studioZ - 1.96;

  const studioY = 0.82 + narrow * 0.34;
  const lookX = narrow > 0 ? -0.28 * narrow : 0;
  const lookY = 0.44 - narrow * 0.14;

  return {
    studioPos: [studioX, studioY, studioZ],
    studioLook: [lookX, lookY, -0.28],
    studioFov,
    introStartPos: [
      -1.95 + narrow * 0.35,
      1.15 + narrow * 0.25,
      2.75 + extraZ * 0.85,
    ],
    introStartLook: [0.08 - narrow * 0.28, 0.42 - narrow * 0.12, -0.32],
    introStartFov: Math.min(62, studioFov + 2),
    fogNear: 3.5 + extraZ,
    fogFar: 14 + extraZ,
  };
}
