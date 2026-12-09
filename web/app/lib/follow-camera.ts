/**
 * 依赖输入：玩家地面位置与朝向、行进速度、帧时间 dt、手动拖转增量与拖动状态、防穿墙边界及视口纵横比。
 * 目标输出：大厅第三人称跟随相机状态、最短弧偏航阻尼、手动拖转后延迟恢复自动回正、
 *   以及沿视线 2D 边界夹取拉近距离的纯函数（支持 useFrame 每帧零分配原地步进）。
 * 任务边界：纯几何与状态逻辑，不依赖 React、DOM 或 Three.js。
 */
import {
  type Aabb2D,
  type CameraPose,
  FRAMING_TALL_ASPECT,
  FRAMING_WIDE_ASPECT,
} from './story-office-layout.ts';

/** 第三人称默认跟随距离（米），位于 3.2–4.2 建议区间内。 */
export const FOLLOW_DISTANCE = 3.8;
/** 注视点高度（米）：对准站姿人偶胸口至颈肩上方，让小人与前方空间同时清晰入画。 */
export const FOLLOW_LOOK_Y = 1.38;
/** 默认俯仰角（弧度，约 32°）：相机高出人偶头顶（~1.90m）约 1.50m。 */
export const FOLLOW_DEFAULT_PITCH = 0.56;
/** 手动上下拖转允许的俯仰范围（弧度），避免过低穿家具或过高变纯俯视。 */
export const FOLLOW_MIN_PITCH = 0.24;
export const FOLLOW_MAX_PITCH = 0.92;
/** 相机最低离地高度（米），高于桌面、显示器与前台台面，避免穿入家具。 */
export const FOLLOW_MIN_CAM_Y = 1.85;

/** 手动转镜头松手后暂停自动回正的延迟时长（秒）。 */
export const FOLLOW_AUTO_ALIGN_DELAY_S = 1.0;
/** 触发自动回正到行进方向背后的最低步行速度（米/秒）。 */
export const FOLLOW_AUTO_ALIGN_MIN_SPEED = 0.25;

/** 偏航自动回正阻尼系数（缓慢柔和，不与操控抢镜头）。 */
export const FOLLOW_YAW_LAMBDA = 2.0;
/** 注视点跟随阻尼系数。 */
export const FOLLOW_LOOK_LAMBDA = 11.0;
/** 离开墙面后距离回弹阻尼系数。 */
export const FOLLOW_DIST_EXPAND_LAMBDA = 7.0;

/** 桌面宽屏与手机竖屏下的第三人称视场角（度）。 */
export const FOLLOW_WIDE_FOV = 48;
export const FOLLOW_TALL_FOV = 62;

/** 屏幕拖动像素到水平偏航/垂直俯仰弧度的灵敏度。 */
export const FOLLOW_DRAG_YAW_SENSITIVITY = 0.0055;
export const FOLLOW_DRAG_PITCH_SENSITIVITY = 0.004;

/** 出生点玩家默认朝向（面向办公室内部 -Z 方向）。 */
export const FOLLOW_INITIAL_FACING_YAW = Math.PI;

/**
 * 第三人称相机 2D 安全边界：
 * - minX / minZ 留出 0.6m 墙内安全距（左墙 x=-8.55，窗墙 z=-5.5），贴近墙时拉近距离不穿墙；
 * - maxX / maxZ 贴近剖面地板开放边外沿适度余量，既保证出生点完整 3.8m 取景，又远离外侧城市楼群（r>=31）。
 */
export const FOLLOW_CAMERA_BOUNDS: Aabb2D = {
  minX: -7.95,
  maxX: 9.1,
  minZ: -4.9,
  maxZ: 7.9,
};

export type FollowCameraState = {
  /** 相机水平偏航角（弧度；相机相对注视点在 +sin(yaw), +cos(yaw) 方向）。 */
  yaw: number;
  /** 相机俯仰角（弧度；正值表示高于注视点向下俯视）。 */
  pitch: number;
  /** 当前经过墙体边界夹取与平滑后的跟随距离（米）。 */
  distance: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  camX: number;
  camY: number;
  camZ: number;
  dragging: boolean;
  /** 松手后剩余的自动回正暂停时间（秒）。 */
  autoAlignCooldownS: number;
  initialized: boolean;
};

export type FollowCameraStepInput = {
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerFacingYaw: number;
  readonly playerSpeed: number;
  readonly dt: number;
  readonly manualDeltaYaw?: number;
  readonly manualDeltaPitch?: number;
  readonly dragging?: boolean;
  readonly instant?: boolean;
  readonly bounds?: Aabb2D;
};

/** 将任意弧度规约到 (-π, π]。 */
export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a <= -Math.PI) a += Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  return a === 0 ? 0 : a;
}

/** 计算从 from 到 to 的最短有向角差，范围 (-π, π]。 */
export function shortestAngleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

/** 按最短弧做指数阻尼角度插值。 */
export function dampAngle(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  const safeDt = Math.max(0, dt);
  if (safeDt <= 0) return normalizeAngle(current);
  const alpha = 1 - Math.exp(-lambda * safeDt);
  return normalizeAngle(current + shortestAngleDelta(current, target) * alpha);
}

/** 根据人物朝向（+sin, +cos）算出正背后的相机偏航角。 */
export function behindYawForFacing(facingYaw: number): number {
  return normalizeAngle(facingYaw + Math.PI);
}

/** 将俯仰角夹取在第三人称允许的区间内。 */
export function clampFollowPitch(pitch: number): number {
  return Math.max(FOLLOW_MIN_PITCH, Math.min(FOLLOW_MAX_PITCH, pitch));
}

/** 按视口纵横比计算第三人称视场角：宽屏紧凑、竖屏略宽以保证人物与前方视野。 */
export function computeFollowFov(aspect: number): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const span = FRAMING_WIDE_ASPECT - FRAMING_TALL_ASPECT;
  const t = Math.max(0, Math.min(1, (FRAMING_WIDE_ASPECT - safeAspect) / span));
  return FOLLOW_WIDE_FOV + (FOLLOW_TALL_FOV - FOLLOW_WIDE_FOV) * t;
}

/**
 * 沿从 (originX, originZ) 出发、位移 (offsetX, offsetZ) 的 2D 线段与安全盒求交，
 * 返回最大比例 t ∈ [0, 1]，确保贴近墙面时沿视线方向拉近相机而不穿墙。
 */
export function clampFollowSegment(
  originX: number,
  originZ: number,
  offsetX: number,
  offsetZ: number,
  bounds: Aabb2D = FOLLOW_CAMERA_BOUNDS,
): number {
  let t = 1;
  if (offsetX < -1e-6 && originX + offsetX < bounds.minX) {
    t = Math.min(t, (bounds.minX - originX) / offsetX);
  } else if (offsetX > 1e-6 && originX + offsetX > bounds.maxX) {
    t = Math.min(t, (bounds.maxX - originX) / offsetX);
  }
  if (offsetZ < -1e-6 && originZ + offsetZ < bounds.minZ) {
    t = Math.min(t, (bounds.minZ - originZ) / offsetZ);
  } else if (offsetZ > 1e-6 && originZ + offsetZ > bounds.maxZ) {
    t = Math.min(t, (bounds.maxZ - originZ) / offsetZ);
  }
  return Math.max(0, Math.min(1, t));
}

/** 创建初始化于人物正背后的第三人称跟随相机状态。 */
export function createFollowCameraState(
  playerX: number,
  playerZ: number,
  facingYaw: number = FOLLOW_INITIAL_FACING_YAW,
  bounds: Aabb2D = FOLLOW_CAMERA_BOUNDS,
): FollowCameraState {
  const state: FollowCameraState = {
    yaw: behindYawForFacing(facingYaw),
    pitch: FOLLOW_DEFAULT_PITCH,
    distance: FOLLOW_DISTANCE,
    lookX: playerX,
    lookY: FOLLOW_LOOK_Y,
    lookZ: playerZ,
    camX: playerX,
    camY: FOLLOW_LOOK_Y + FOLLOW_DISTANCE * Math.sin(FOLLOW_DEFAULT_PITCH),
    camZ: playerZ + FOLLOW_DISTANCE * Math.cos(FOLLOW_DEFAULT_PITCH),
    dragging: false,
    autoAlignCooldownS: 0,
    initialized: false,
  };
  stepFollowCameraInPlace(
    state,
    playerX,
    playerZ,
    facingYaw,
    0,
    0,
    0,
    0,
    false,
    true,
    bounds,
  );
  return state;
}

/** 重置跟随相机到人物正背后默认俯仰（如退出对话/项目面板回到大厅时）。 */
export function resetFollowCameraBehind(
  state: FollowCameraState,
  playerX: number,
  playerZ: number,
  facingYaw: number,
  bounds: Aabb2D = FOLLOW_CAMERA_BOUNDS,
): void {
  state.yaw = behindYawForFacing(facingYaw);
  state.pitch = FOLLOW_DEFAULT_PITCH;
  state.dragging = false;
  state.autoAlignCooldownS = 0;
  state.initialized = false;
  stepFollowCameraInPlace(
    state,
    playerX,
    playerZ,
    facingYaw,
    0,
    0,
    0,
    0,
    false,
    true,
    bounds,
  );
}

function updateFollowOrientation(
  state: FollowCameraState,
  playerFacingYaw: number,
  playerSpeed: number,
  safeDt: number,
  manualDeltaYaw: number,
  manualDeltaPitch: number,
  dragging: boolean,
): boolean {
  const hasManual = dragging || manualDeltaYaw !== 0 || manualDeltaPitch !== 0;
  if (hasManual) {
    state.yaw = normalizeAngle(state.yaw + manualDeltaYaw);
    state.pitch = clampFollowPitch(state.pitch + manualDeltaPitch);
    state.autoAlignCooldownS = FOLLOW_AUTO_ALIGN_DELAY_S;
    state.dragging = dragging;
    return true;
  }

  if (state.dragging) {
    state.dragging = false;
    state.autoAlignCooldownS = FOLLOW_AUTO_ALIGN_DELAY_S;
  } else if (state.autoAlignCooldownS > 0) {
    state.autoAlignCooldownS = Math.max(0, state.autoAlignCooldownS - safeDt);
  }

  if (
    state.autoAlignCooldownS <= 0 &&
    playerSpeed > FOLLOW_AUTO_ALIGN_MIN_SPEED
  ) {
    const targetYaw = behindYawForFacing(playerFacingYaw);
    // 偏航自动回正始终使用阻尼插值，避免侧走时单帧 90° 跳变导致操控方向翻转。
    state.yaw = dampAngle(state.yaw, targetYaw, FOLLOW_YAW_LAMBDA, safeDt);
  }
  return false;
}

function updateFollowLookTarget(
  state: FollowCameraState,
  playerX: number,
  playerZ: number,
  safeDt: number,
  snap: boolean,
): void {
  if (snap) {
    state.lookX = playerX;
    state.lookY = FOLLOW_LOOK_Y;
    state.lookZ = playerZ;
    return;
  }
  const lookAlpha = 1 - Math.exp(-FOLLOW_LOOK_LAMBDA * safeDt);
  state.lookX += (playerX - state.lookX) * lookAlpha;
  state.lookY += (FOLLOW_LOOK_Y - state.lookY) * lookAlpha;
  state.lookZ += (playerZ - state.lookZ) * lookAlpha;
}

function updateFollowPosition(
  state: FollowCameraState,
  safeDt: number,
  snap: boolean,
  bounds: Aabb2D,
): number {
  const cosPitch = Math.cos(state.pitch);
  const sinPitch = Math.sin(state.pitch);
  const sinYaw = Math.sin(state.yaw);
  const cosYaw = Math.cos(state.yaw);
  const fullHoriz = FOLLOW_DISTANCE * cosPitch;
  const segT = clampFollowSegment(
    state.lookX,
    state.lookZ,
    sinYaw * fullHoriz,
    cosYaw * fullHoriz,
    bounds,
  );
  const targetDist = FOLLOW_DISTANCE * segT;

  if (snap || targetDist <= state.distance) {
    // 贴近墙面时立即收近距离，避免相机穿入墙体。
    state.distance = targetDist;
  } else {
    const distAlpha = 1 - Math.exp(-FOLLOW_DIST_EXPAND_LAMBDA * safeDt);
    state.distance += (targetDist - state.distance) * distAlpha;
  }

  const effHoriz = state.distance * cosPitch;
  const rawCamX = state.lookX + sinYaw * effHoriz;
  const rawCamZ = state.lookZ + cosYaw * effHoriz;
  state.camX = Math.max(bounds.minX, Math.min(bounds.maxX, rawCamX));
  state.camZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, rawCamZ));

  // 贴墙距离被拉近时适度维持相机高度，防止贴地或穿入桌椅。
  const vertDist = Math.max(FOLLOW_DISTANCE * 0.65, state.distance);
  state.camY = Math.max(FOLLOW_MIN_CAM_Y, state.lookY + vertDist * sinPitch);
  return targetDist;
}

/**
 * 原地单步更新第三人称跟随相机（零堆分配，供 useFrame 每帧调用）。
 * 返回是否已收敛静止（供 frameloop="demand" 决定是否停止 invalidate）。
 */
export function stepFollowCameraInPlace(
  state: FollowCameraState,
  playerX: number,
  playerZ: number,
  playerFacingYaw: number,
  playerSpeed: number,
  dt: number,
  manualDeltaYaw = 0,
  manualDeltaPitch = 0,
  dragging = false,
  instant = false,
  bounds: Aabb2D = FOLLOW_CAMERA_BOUNDS,
): boolean {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  const snap = !state.initialized || instant;
  const hasManual = updateFollowOrientation(
    state,
    playerFacingYaw,
    playerSpeed,
    safeDt,
    manualDeltaYaw,
    manualDeltaPitch,
    dragging,
  );
  updateFollowLookTarget(state, playerX, playerZ, safeDt, snap);
  const targetDist = updateFollowPosition(state, safeDt, snap, bounds);
  state.initialized = true;

  if (hasManual || playerSpeed > 0.05) return false;
  const lookDiff =
    Math.abs(state.lookX - playerX) + Math.abs(state.lookZ - playerZ);
  const distDiff = Math.abs(state.distance - targetDist);
  return lookDiff <= 0.004 && distDiff <= 0.004;
}

/** 便于单测与非每帧场景调用的对象入参封装。 */
export function stepFollowCamera(
  state: FollowCameraState,
  input: FollowCameraStepInput,
): { readonly settled: boolean } {
  const settled = stepFollowCameraInPlace(
    state,
    input.playerX,
    input.playerZ,
    input.playerFacingYaw,
    input.playerSpeed,
    input.dt,
    input.manualDeltaYaw ?? 0,
    input.manualDeltaPitch ?? 0,
    input.dragging ?? false,
    input.instant ?? false,
    input.bounds ?? FOLLOW_CAMERA_BOUNDS,
  );
  return { settled };
}

/** 将当前跟随相机状态转为不可变 CameraPose（用于切换过渡目标与单测断言）。 */
export function followStateToCameraPose(
  state: FollowCameraState,
  aspect: number,
): CameraPose {
  return {
    position: [state.camX, state.camY, state.camZ],
    lookAt: [state.lookX, state.lookY, state.lookZ],
    fov: computeFollowFov(aspect),
  };
}
