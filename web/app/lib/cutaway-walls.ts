/**
 * 依赖输入：相机世界坐标、剖面墙体平面（基准点与外法线）、当前隐藏态、滞回阈值与帧时间。
 * 目标输出：剖面模型两面墙的平面定义、相机位于墙外侧时带滞回的隐藏判定纯函数，
 *   以及墙体淡入淡出可见度步进与墙面可交互目标映射。
 * 任务边界：纯数值与几何逻辑，不依赖 React、DOM 或 Three.js；调用方可在每帧零分配调用。
 */
import type { StoryInteractTarget } from './story-discoverables.ts';

export type WallId = 'window' | 'left';

export type Vec3Tuple = readonly [number, number, number];

export type WallPlaneSpec = {
  readonly id: WallId;
  /** 墙面基准点（世界坐标）。 */
  readonly point: Vec3Tuple;
  /** 指向房间外侧的单位法线。 */
  readonly outwardNormal: Vec3Tuple;
};

export type CutawayHysteresis = {
  /** 相机沿外法线超过此距离时隐藏墙体（米）。 */
  readonly hideThreshold: number;
  /** 相机回到外法线低于此距离时恢复墙体（米），小于 hideThreshold 以形成滞回区。 */
  readonly showThreshold: number;
};

/** 默认滞回区间：越过墙平面外侧 0.2m 隐藏，回到内侧 0.25m 恢复，避免边界闪烁。 */
export const DEFAULT_CUTAWAY_HYSTERESIS: CutawayHysteresis = {
  hideThreshold: 0.2,
  showThreshold: -0.25,
};

/** 墙体淡入淡出时长（秒），约 250ms。 */
export const WALL_FADE_DURATION_S = 0.25;

/** 悬浮剖面模型办公室的两面墙平面定义（后侧落地窗墙 z=-5.5、左侧青绿主题墙 x=-8.55）。 */
export const OFFICE_WALL_PLANES: Readonly<Record<WallId, WallPlaneSpec>> = {
  window: {
    id: 'window',
    point: [0, 0, -5.5],
    outwardNormal: [0, 0, -1],
  },
  left: {
    id: 'left',
    point: [-8.55, 0, 0.2],
    outwardNormal: [-1, 0, 0],
  },
};

/** 依附在各面墙上的可交互目标，用于在墙体隐藏时同步清理悬停状态。 */
export const WALL_INTERACT_TARGETS: Readonly<
  Record<WallId, readonly StoryInteractTarget[]>
> = {
  window: [],
  left: ['easter:github-wall', 'easter:whiteboard'],
};

/** 相机位置到墙平面的有向距离（正值表示在墙外侧，负值表示在室内一侧）。 */
export function wallSignedDistanceXYZ(
  cx: number,
  cy: number,
  cz: number,
  plane: WallPlaneSpec,
): number {
  return (
    (cx - plane.point[0]) * plane.outwardNormal[0] +
    (cy - plane.point[1]) * plane.outwardNormal[1] +
    (cz - plane.point[2]) * plane.outwardNormal[2]
  );
}

/** 元组版本的有向距离计算，便于单测和调用方传参。 */
export function wallSignedDistance(
  cameraPos: Vec3Tuple,
  plane: WallPlaneSpec,
): number {
  return wallSignedDistanceXYZ(cameraPos[0], cameraPos[1], cameraPos[2], plane);
}

/**
 * 判断墙体是否应当隐藏（零分配标量版本，供 useFrame 直接调用）：
 * - 当前可见时：相机到达墙外侧且距离 >= hideThreshold 才隐藏；
 * - 当前隐藏时：相机需回到室内一侧且距离 <= showThreshold 才恢复。
 */
export function shouldHideWallXYZ(
  cx: number,
  cy: number,
  cz: number,
  plane: WallPlaneSpec,
  currentlyHidden: boolean,
  hysteresis: CutawayHysteresis = DEFAULT_CUTAWAY_HYSTERESIS,
): boolean {
  const dist = wallSignedDistanceXYZ(cx, cy, cz, plane);
  if (currentlyHidden) {
    return dist > hysteresis.showThreshold;
  }
  return dist >= hysteresis.hideThreshold;
}

/** 给定相机位置、墙平面与当前隐藏状态，返回下一帧该墙是否应当隐藏（含滞回）。 */
export function shouldHideWall(
  cameraPos: Vec3Tuple,
  plane: WallPlaneSpec,
  currentlyHidden: boolean,
  hysteresis: CutawayHysteresis = DEFAULT_CUTAWAY_HYSTERESIS,
): boolean {
  return shouldHideWallXYZ(
    cameraPos[0],
    cameraPos[1],
    cameraPos[2],
    plane,
    currentlyHidden,
    hysteresis,
  );
}

/**
 * 单步推进墙体可见度（0 = 完全隐藏，1 = 完全显示）。
 * instant 为 true（如 prefers-reduced-motion: reduce 或软件渲染）时直接切换不做过渡。
 */
export function stepWallVisibility(
  current: number,
  hidden: boolean,
  dt: number,
  instant: boolean,
  durationS: number = WALL_FADE_DURATION_S,
): number {
  const target = hidden ? 0 : 1;
  if (instant || durationS <= 0) return target;
  const step = Math.max(0, dt) / durationS;
  if (current < target) return Math.min(target, current + step);
  if (current > target) return Math.max(target, current - step);
  return target;
}

/** [0, 1] 区间平滑过渡曲线，用于将线性可见度映射为柔和不透明度。 */
export function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
