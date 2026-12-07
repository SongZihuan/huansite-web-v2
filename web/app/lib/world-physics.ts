/**
 * 依赖输入：玩家移动输入（键盘或虚拟摇杆）、时间步长与地标坐标配置。
 * 目标输出：代码世界载具的平滑动力学更新、圆形边界防掉落、地标柱体碰撞与近距触发判定。
 * 任务边界：纯数值仿真与时间轴缓动函数，不依赖 React、DOM 或 Three.js。
 */

export type WorldPhase = 'intro' | 'studio' | 'portal' | 'world';

export type LandmarkId = 'projects' | 'writing' | 'chat';

export type LandmarkSpec = {
  readonly id: LandmarkId;
  readonly to: '/projects' | '/writing/anchor' | '/chat';
  readonly x: number;
  readonly z: number;
  readonly pillarRadius: number;
  readonly triggerRadius: number;
  readonly accent: string;
};

export type DriveInput = {
  readonly moveX: number;
  readonly moveZ: number;
  readonly boost: boolean;
};

export type PlayerCraftState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  bank: number;
  pitch: number;
  speed: number;
  boosting: boolean;
};

export const INTRO_DURATION_S = 4.0;
export const PORTAL_DURATION_S = 1.45;
export const WORLD_RADIUS = 38;
export const CRAFT_RADIUS = 0.9;
export const SPAWN_X = 0;
export const SPAWN_Z = 8.5;

const MAX_STEP_S = 0.05;
const BASE_ACCEL = 30;
const BOOST_ACCEL_MULT = 1.6;
const BASE_MAX_SPEED = 11.5;
const BOOST_MAX_SPEED = 18.5;
const LINEAR_DRAG = 5.4;
const HEADING_TURN_RATE = 10.5;
const STOP_EPSILON = 0.015;

export const WORLD_LANDMARKS: readonly LandmarkSpec[] = [
  {
    id: 'projects',
    to: '/projects',
    x: -12,
    z: -7,
    pillarRadius: 2.35,
    triggerRadius: 6.4,
    accent: '#38bdf8',
  },
  {
    id: 'writing',
    to: '/writing/anchor',
    x: 0,
    z: -15,
    pillarRadius: 2.35,
    triggerRadius: 6.4,
    accent: '#f59e0b',
  },
  {
    id: 'chat',
    to: '/chat',
    x: 12,
    z: -7,
    pillarRadius: 2.35,
    triggerRadius: 6.4,
    accent: '#34d399',
  },
] as const;

export function createInitialCraftState(): PlayerCraftState {
  return {
    x: SPAWN_X,
    z: SPAWN_Z,
    vx: 0,
    vz: 0,
    heading: 0,
    bank: 0,
    pitch: 0,
    speed: 0,
    boosting: false,
  };
}

export function normalizeDriveInput(input: DriveInput): DriveInput {
  const rawX = Number.isFinite(input.moveX) ? input.moveX : 0;
  const rawZ = Number.isFinite(input.moveZ) ? input.moveZ : 0;
  const len = Math.hypot(rawX, rawZ);
  if (len <= 1e-4) {
    return { moveX: 0, moveZ: 0, boost: false };
  }
  const scale = len > 1 ? 1 / len : 1;
  return {
    moveX: rawX * scale,
    moveZ: rawZ * scale,
    boost: input.boost && len > 0.15,
  };
}

export function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function stepPlayerCraft(
  craft: PlayerCraftState,
  rawInput: DriveInput,
  deltaSeconds: number,
  landmarks: readonly LandmarkSpec[] = WORLD_LANDMARKS,
): void {
  const dt = Math.min(Math.max(deltaSeconds, 0), MAX_STEP_S);
  if (dt <= 0) return;

  const input = normalizeDriveInput(rawInput);
  const inputMag = Math.hypot(input.moveX, input.moveZ);
  const accel = BASE_ACCEL * (input.boost ? BOOST_ACCEL_MULT : 1);
  const maxSpeed = input.boost ? BOOST_MAX_SPEED : BASE_MAX_SPEED;

  craft.vx += input.moveX * accel * dt;
  craft.vz += input.moveZ * accel * dt;

  const damp = Math.exp(-LINEAR_DRAG * dt);
  craft.vx *= damp;
  craft.vz *= damp;

  const speed = Math.hypot(craft.vx, craft.vz);
  if (speed > maxSpeed) {
    const ratio = maxSpeed / speed;
    craft.vx *= ratio;
    craft.vz *= ratio;
  } else if (speed < STOP_EPSILON && inputMag === 0) {
    craft.vx = 0;
    craft.vz = 0;
  }

  craft.x += craft.vx * dt;
  craft.z += craft.vz * dt;

  resolveLandmarkCollisions(craft, landmarks);
  clampToWorldBoundary(craft, WORLD_RADIUS - CRAFT_RADIUS);

  const nextSpeed = Math.hypot(craft.vx, craft.vz);
  craft.speed = nextSpeed;
  craft.boosting = input.boost && nextSpeed > 2.5;

  let turnDelta = 0;
  if (nextSpeed > 0.25) {
    const targetHeading = Math.atan2(-craft.vx, -craft.vz);
    turnDelta = shortestAngleDelta(craft.heading, targetHeading);
    const turnAlpha = 1 - Math.exp(-HEADING_TURN_RATE * dt);
    craft.heading += turnDelta * turnAlpha;
  }

  const targetBank = Math.max(-0.42, Math.min(0.42, turnDelta * 0.55));
  const targetPitch = Math.max(
    -0.22,
    Math.min(0.18, -(nextSpeed / BOOST_MAX_SPEED) * 0.16),
  );
  const tiltAlpha = 1 - Math.exp(-9 * dt);
  craft.bank += (targetBank - craft.bank) * tiltAlpha;
  craft.pitch += (targetPitch - craft.pitch) * tiltAlpha;
}

function resolveLandmarkCollisions(
  craft: PlayerCraftState,
  landmarks: readonly LandmarkSpec[],
): void {
  for (const lm of landmarks) {
    const dx = craft.x - lm.x;
    const dz = craft.z - lm.z;
    const minDist = lm.pillarRadius + CRAFT_RADIUS;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) continue;
    const dist = Math.sqrt(distSq);
    const nx = dist > 1e-4 ? dx / dist : 0;
    const nz = dist > 1e-4 ? dz / dist : 1;
    craft.x = lm.x + nx * minDist;
    craft.z = lm.z + nz * minDist;
    const radialVel = craft.vx * nx + craft.vz * nz;
    if (radialVel < 0) {
      craft.vx -= nx * radialVel * 1.15;
      craft.vz -= nz * radialVel * 1.15;
    }
  }
}

function clampToWorldBoundary(
  craft: PlayerCraftState,
  maxRadius: number,
): void {
  const distSq = craft.x * craft.x + craft.z * craft.z;
  if (distSq <= maxRadius * maxRadius) return;
  const dist = Math.sqrt(distSq);
  const nx = craft.x / dist;
  const nz = craft.z / dist;
  craft.x = nx * maxRadius;
  craft.z = nz * maxRadius;
  const outwardVel = craft.vx * nx + craft.vz * nz;
  if (outwardVel > 0) {
    craft.vx -= nx * outwardVel * 1.25;
    craft.vz -= nz * outwardVel * 1.25;
  }
}

export function findNearbyLandmark(
  x: number,
  z: number,
  landmarks: readonly LandmarkSpec[] = WORLD_LANDMARKS,
): LandmarkSpec | null {
  let best: LandmarkSpec | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const lm of landmarks) {
    const dx = x - lm.x;
    const dz = z - lm.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= lm.triggerRadius * lm.triggerRadius && distSq < bestDistSq) {
      best = lm;
      bestDistSq = distSq;
    }
  }
  return best;
}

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
