/**
 * 依赖输入：指针按下与抬起的屏幕坐标、时间戳、R3F 位移 delta、过程中峰值位移与是否多指触控。
 * 目标输出：区分「拖动（转视角/缩放）」与「点击（走动/交互）」的纯判定函数与阈值常量。
 * 任务边界：纯数值逻辑，不依赖 React、DOM 或 Three.js。
 */

/** 判定为拖动的最大点击允许位移（CSS 像素）。 */
export const CLICK_MAX_DISTANCE_PX = 6;
/** 按住超过该时长（毫秒）且存在位移时，判定为拖动而非点击。 */
export const CLICK_LONG_PRESS_MS = 300;
/** 长按场景下视作「有位移」的最小像素阈值。 */
export const CLICK_LONG_PRESS_MAX_DISTANCE_PX = 1;

export type PointerGestureSample = {
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly startTimeMs: number;
  readonly endTimeMs: number;
  /** R3F 事件提供的 event.delta（像素位移），可选。 */
  readonly deltaPx?: number;
  /** 拖动过程中距离起点的最大位移（防止拖出再拖回起点误判为点击），可选。 */
  readonly maxDistancePx?: number;
  /** 过程中是否出现过多指触控（双指缩放等），可选。 */
  readonly multiTouch?: boolean;
};

/** 计算一次指针手势的有效位移（取起止直线距离、deltaPx 与过程峰值位移的最大值）。 */
export function pointerMoveDistance(sample: {
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly deltaPx?: number;
  readonly maxDistancePx?: number;
}): number {
  let dist = Math.hypot(
    sample.endX - sample.startX,
    sample.endY - sample.startY,
  );
  if (sample.deltaPx !== undefined && Number.isFinite(sample.deltaPx)) {
    dist = Math.max(dist, Math.max(0, sample.deltaPx));
  }
  if (
    sample.maxDistancePx !== undefined &&
    Number.isFinite(sample.maxDistancePx)
  ) {
    dist = Math.max(dist, Math.max(0, sample.maxDistancePx));
  }
  return dist;
}

/**
 * 判断一次按下-抬起手势是否属于拖动：
 * - 多指触控（缩放等）→ 拖动；
 * - 位移超过 6px → 拖动；
 * - 按住时长达到 300ms 且存在位移（> 1px）→ 拖动。
 */
export function isDragGesture(sample: PointerGestureSample): boolean {
  if (sample.multiTouch) return true;
  const dist = pointerMoveDistance(sample);
  if (dist > CLICK_MAX_DISTANCE_PX) return true;
  const durationMs = Math.max(0, sample.endTimeMs - sample.startTimeMs);
  if (
    durationMs >= CLICK_LONG_PRESS_MS &&
    dist > CLICK_LONG_PRESS_MAX_DISTANCE_PX
  ) {
    return true;
  }
  return false;
}

/** 判断一次按下-抬起手势是否可视为有效点击（用于地面寻路或 3D 物体交互）。 */
export function isClickGesture(sample: PointerGestureSample): boolean {
  return !isDragGesture(sample);
}
