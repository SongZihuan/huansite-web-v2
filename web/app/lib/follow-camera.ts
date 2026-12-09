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
/**
 * 触发偏航自动回正所需的最低前进输入分量（归一化 -moveZ / |move|）。
 * 0.5 对应正前方 ±60° 扇区：纯 W 与前斜向（如 W+D）允许回正，
 * 纯横移（A/D，分量 0）与后退（S/S+A/S+D，分量 ≤ 0）完全不触发自动回正。
 */
export const FOLLOW_AUTO_ALIGN_MIN_FORWARD = 0.5;
/** 移动输入死区阈值（与 stepOfficeWalker 保持一致）。 */
export const FOLLOW_WALK_INPUT_EPS = 0.05;
/** 判定输入方向发生离散切换（如 W+D 松开 D 变 W）的增量阈值。 */
export const FOLLOW_WALK_INPUT_CHANGE_EPS = 0.35;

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
  /** 是否允许偏航自动回正（缺省时若提供了移动输入则按前进分量判定，否则默认 true）。 */
  readonly allowAutoAlign?: boolean;
  /** 相机相对横向移动输入（右为正）。 */
  readonly moveX?: number;
  /** 相机相对前后移动输入（前 W 为负，后 S 为正）。 */
  readonly moveZ?: number;
  /** 是否处于点击地面自动寻路状态。 */
  readonly hasWalkTarget?: boolean;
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

/**
 * 判定当前移动输入是否应允许相机偏航自动对齐到人物背后：
 * - 点击地面自动寻路（世界坐标目标，无键盘/摇杆输入）：允许回正；
 * - 键盘/摇杆定向输入：仅当前进分量（-moveZ / |move|）不低于阈值时允许回正，
 *   后退与横移一律禁止自动回正，避免相机与输入互相反馈持续转圈；
 * - 松开按键后的惯性滑行（无输入且无寻路目标）：禁止回正，避免松手瞬间镜头晃动。
 */
export function shouldAutoAlignFollowYaw(
  moveX: number,
  moveZ: number,
  hasWalkTarget = false,
): boolean {
  const len = Math.hypot(moveX, moveZ);
  if (len <= FOLLOW_WALK_INPUT_EPS) return hasWalkTarget;
  return -moveZ / len >= FOLLOW_AUTO_ALIGN_MIN_FORWARD;
}

/**
 * 计算将键盘/摇杆相对输入投射到世界坐标时所用的稳定参考偏航：
 * - 无输入、手动拖转相机或非前进输入时，直接跟随当前相机偏航；
 * - 持续按住前向输入（W / 前斜向）且自动回正生效时，锁定输入起始偏航，
 *   防止自动回正把偏航变化反向喂回移动方向导致转圈；
 * - 输入方向发生明显切换（如松开 D 从 W+D 切到 W）时立即刷新为当前相机偏航。
 */
export function resolveWalkReferenceYaw(
  currentRefYaw: number,
  cameraYaw: number,
  moveX: number,
  moveZ: number,
  prevMoveX: number,
  prevMoveZ: number,
  manualCameraControl: boolean,
  autoAlignActive: boolean,
): number {
  const len = Math.hypot(moveX, moveZ);
  if (len <= FOLLOW_WALK_INPUT_EPS || manualCameraControl || !autoAlignActive) {
    return cameraYaw;
  }
  const prevLen = Math.hypot(prevMoveX, prevMoveZ);
  if (prevLen <= FOLLOW_WALK_INPUT_EPS) {
    return cameraYaw;
  }
  if (
    Math.hypot(moveX - prevMoveX, moveZ - prevMoveZ) >
    FOLLOW_WALK_INPUT_CHANGE_EPS
  ) {
    return cameraYaw;
  }
  return currentRefYaw;
}

/** 根据参考偏航计算键盘/摇杆输入对应的世界行进朝向角（无有效输入时返回 null）。 */
export function computeInputWorldHeading(
  moveX: number,
  moveZ: number,
  referenceYaw: number,
): number | null {
  const len = Math.hypot(moveX, moveZ);
  if (len <= FOLLOW_WALK_INPUT_EPS) return null;
  const cos = Math.cos(referenceYaw);
  const sin = Math.sin(referenceYaw);
  const mx = moveX * cos + moveZ * sin;
  const mz = -moveX * sin + moveZ * cos;
  return normalizeAngle(Math.atan2(mx, mz));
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
  allowAutoAlign: boolean,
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
    allowAutoAlign &&
    state.autoAlignCooldownS <= 0 &&
    playerSpeed > FOLLOW_AUTO_ALIGN_MIN_SPEED
  ) {
    const targetYaw = behindYawForFacing(playerFacingYaw);
    // 偏航自动回正仅在前进为主或自动寻路时以阻尼插值生效，避免非前进走动持续转圈。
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
  allowAutoAlign = true,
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
    allowAutoAlign,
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

function resolveInputAutoAlign(input: FollowCameraStepInput): boolean {
  if (input.allowAutoAlign !== undefined) return input.allowAutoAlign;
  if (
    input.moveX !== undefined ||
    input.moveZ !== undefined ||
    input.hasWalkTarget !== undefined
  ) {
    return shouldAutoAlignFollowYaw(
      input.moveX ?? 0,
      input.moveZ ?? 0,
      input.hasWalkTarget ?? false,
    );
  }
  return true;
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
    resolveInputAutoAlign(input),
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

export type OrbitLimits = {
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
};

/**
 * 计算从任意相机位姿（例如第三人称近距跟随 3.8m 或对话推近）无缝交接给 OrbitControls 时的有效限幅：
 * 临时包络当前距离与极角，避免 OrbitControls.update() 在切换首帧按默认 minDistance/极角把相机瞬间弹开；
 * 原地写入 out，供 useFrame 每帧零分配调用。
 */
export function computeOrbitHandoffLimitsInPlace(
  camX: number,
  camY: number,
  camZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  base: Readonly<OrbitLimits>,
  out: OrbitLimits,
): OrbitLimits {
  const dx = camX - targetX;
  const dy = camY - targetY;
  const dz = camZ - targetZ;
  const dist = Math.hypot(dx, dy, dz);
  const safeDist = Math.max(0.1, dist);
  const polar =
    dist > 1e-6
      ? Math.acos(Math.max(-1, Math.min(1, dy / dist)))
      : (base.minPolarAngle + base.maxPolarAngle) * 0.5;
  out.minDistance = Math.min(base.minDistance, safeDist);
  out.maxDistance = Math.max(base.maxDistance, safeDist);
  out.minPolarAngle = Math.min(base.minPolarAngle, Math.max(0.02, polar));
  out.maxPolarAngle = Math.max(
    base.maxPolarAngle,
    Math.min(Math.PI - 0.02, polar),
  );
  return out;
}

/** 便于单测调用的非原地封装。 */
export function computeOrbitHandoffLimits(
  camPos: readonly [number, number, number],
  target: readonly [number, number, number],
  base: Readonly<OrbitLimits>,
): OrbitLimits {
  return computeOrbitHandoffLimitsInPlace(
    camPos[0],
    camPos[1],
    camPos[2],
    target[0],
    target[1],
    target[2],
    base,
    {
      minDistance: base.minDistance,
      maxDistance: base.maxDistance,
      minPolarAngle: base.minPolarAngle,
      maxPolarAngle: base.maxPolarAngle,
    },
  );
}

/**
 * 计算固定预设或近景聚焦位姿落定后 OrbitControls 应使用的有效限幅：
 * 保证位姿自身的距离与极角落在有效区间内，避免近景预设/工位推近落定后被 controls.update() 弹回默认 minDistance 以外；
 * 常规远景位姿则自然保持基础限幅。
 */
export function resolveOrbitLimitsForPose(
  pose: CameraPose,
  base: Readonly<OrbitLimits>,
): OrbitLimits {
  return computeOrbitHandoffLimits(pose.position, pose.lookAt, base);
}

/**
 * 若过渡中途被用户拖拽打断导致限幅仍处于临时放宽状态，
 * 随着用户缩放或转动进入常规轨道区间时单调收紧回默认限幅，不在当前位置产生跳变。
 */
export function ratchetOrbitLimitsInPlace(
  currentDistance: number,
  currentPolar: number,
  base: Readonly<OrbitLimits>,
  limits: OrbitLimits,
): void {
  if (limits.minDistance < base.minDistance) {
    limits.minDistance = Math.min(
      base.minDistance,
      Math.max(limits.minDistance, currentDistance),
    );
  }
  if (limits.maxDistance > base.maxDistance) {
    limits.maxDistance = Math.max(
      base.maxDistance,
      Math.min(limits.maxDistance, currentDistance),
    );
  }
  if (limits.minPolarAngle < base.minPolarAngle) {
    limits.minPolarAngle = Math.min(
      base.minPolarAngle,
      Math.max(limits.minPolarAngle, currentPolar),
    );
  }
  if (limits.maxPolarAngle > base.maxPolarAngle) {
    limits.maxPolarAngle = Math.max(
      base.maxPolarAngle,
      Math.min(limits.maxPolarAngle, currentPolar),
    );
  }
}

export type OrbitPresetTransitionDecisionInput = {
  /** 用户在当前预设/聚焦下是否已手动旋转或缩放过轨道视角。 */
  readonly userOrbited: boolean;
  /** stage（如 office / chat / projects）是否变化。 */
  readonly stageChanged: boolean;
  /** 操控模式（free / fixed）是否变化。 */
  readonly controlModeChanged: boolean;
  /** 预设机位（overview / desks / reception）是否变化。 */
  readonly presetChanged: boolean;
  /** 业务聚焦目标（focus）是否变化。 */
  readonly focusChanged: boolean;
};

/**
 * 判断俯视全景（orbit/fixed）模式下是否应启动「回到预设/聚焦」的镜头过渡：
 * - stage / 模式 / 预设 / 聚焦任一变化时必须启动过渡；
 * - 仅视口尺寸或数据变化时，若用户已经手动转过或缩放过视角则不重置，
 *   仅在用户尚未手动调整、仍停留在预设位姿时按新宽高比重新取景。
 */
export function shouldStartOrbitPresetTransition(
  input: OrbitPresetTransitionDecisionInput,
): boolean {
  const viewChanged =
    input.stageChanged ||
    input.controlModeChanged ||
    input.presetChanged ||
    input.focusChanged;
  if (viewChanged) return true;
  return !input.userOrbited;
}

/** 判定用户真实拖动或缩放轨道相机的最小归一化变化阈值（约 0.001 rad / 0.1% 缩放）。 */
export const ORBIT_USER_CHANGE_EPSILON = 1e-3;

/**
 * 计算两次轨道相机快照之间的归一化变化量（相对镜头到注视点距离的比例），
 * 用于区分真实的手动旋转/缩放与无位移点击或微小数值抖动。
 */
export function computeOrbitCameraChangeMagnitude(
  prevPos: readonly [number, number, number],
  prevTarget: readonly [number, number, number],
  nextPos: readonly [number, number, number],
  nextTarget: readonly [number, number, number],
): number {
  const refDist = Math.max(
    1e-3,
    Math.hypot(
      prevPos[0] - prevTarget[0],
      prevPos[1] - prevTarget[1],
      prevPos[2] - prevTarget[2],
    ),
  );
  const posDelta = Math.hypot(
    nextPos[0] - prevPos[0],
    nextPos[1] - prevPos[1],
    nextPos[2] - prevPos[2],
  );
  const targetDelta = Math.hypot(
    nextTarget[0] - prevTarget[0],
    nextTarget[1] - prevTarget[1],
    nextTarget[2] - prevTarget[2],
  );
  return (posDelta + targetDelta) / refDist;
}

export type OrbitInteractionDecisionInput = {
  /** 用户当前是否处于 OrbitControls 交互中（start 到 end 之间）。 */
  readonly interacting: boolean;
  /** 本次事件是否由程序同步 OrbitControls（如过渡帧 handoff）触发。 */
  readonly programmaticSync: boolean;
  /** 相机位置或注视目标是否发生了可感知的用户变化。 */
  readonly cameraChanged: boolean;
  /** 当前是否正处于预设或聚焦的自动镜头过渡中。 */
  readonly transitioning: boolean;
};

export type OrbitInteractionDecision = {
  /** 是否应取消正在进行的预设/聚焦自动镜头过渡。 */
  readonly cancelTransition: boolean;
  /** 是否应标记用户已手动调整过轨道视角（userOrbited）。 */
  readonly markUserOrbited: boolean;
};

/**
 * 判断俯视全景下一次轨道交互事件是否应打断镜头过渡并标记用户已手动取景：
 * - 非交互期、程序同步期，或未发生可感知相机变化（纯点击空地或点击 3D 物体）时，
 *   既不取消过渡，也不置位 userOrbited；
 * - 仅当用户在交互中确实拖动或缩放了相机时，才置位 userOrbited，并在过渡中取消过渡。
 */
export function resolveOrbitInteractionChange(
  input: OrbitInteractionDecisionInput,
): OrbitInteractionDecision {
  const userMovedCamera =
    input.interacting && !input.programmaticSync && input.cameraChanged;
  if (!userMovedCamera) {
    return { cancelTransition: false, markUserOrbited: false };
  }
  return {
    cancelTransition: input.transitioning,
    markUserOrbited: true,
  };
}
