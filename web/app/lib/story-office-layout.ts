/**
 * 依赖输入：业务清单（含槽位映射后的 desk）、玩家位置、移动输入或目标点、视口纵横比与视口宽度。
 * 目标输出：办公室工位槽位布局、AABB 碰撞体与碰撞修正、可发现物清单、近距交互判定、
 *   按纵横比与布局断点自适应的固定机位、跟随机位与推近机位，以及相机阻尼收敛与步行动力学纯函数。
 * 任务边界：纯几何与状态逻辑，不依赖 React、DOM 或 Three.js。
 */
import type { Business, BusinessDesk } from './businesses.ts';
import {
  computeProjectsCameraPose,
  PROJECTS_MONITOR_SPEC,
} from './monitor-screen.ts';
import {
  blendPose,
  type FrameInsets,
  type FrameTarget,
  fitPoseToTargets,
} from './office-framing.ts';
import {
  type CameraPresetId,
  getDiscoverableIds,
  type InteractableKind,
  type NearbyInteractable,
  STATIC_DISCOVERABLE_IDS,
  type StaticDiscoverableId,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryQualityPreference,
  type StoryStage,
  type WalkInput,
} from './story-discoverables.ts';

export {
  type CameraPresetId,
  computeProjectsCameraPose,
  getDiscoverableIds,
  type InteractableKind,
  type NearbyInteractable,
  STATIC_DISCOVERABLE_IDS,
  type StaticDiscoverableId,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryQualityPreference,
  type StoryStage,
  type WalkInput,
};

export type Vec3Tuple = readonly [number, number, number];

export type CameraPose = {
  readonly position: Vec3Tuple;
  readonly lookAt: Vec3Tuple;
  readonly fov: number;
};

export type Aabb2D = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
};

export type OfficeDeskSlot = {
  readonly slotIndex: number;
  readonly slotId: string;
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly color: string;
  readonly seatX: number;
  readonly seatZ: number;
  readonly business: Business | null;
};

export type OfficeInteractablePoint = {
  readonly id: StoryInteractTarget;
  readonly kind: InteractableKind;
  readonly x: number;
  readonly z: number;
  readonly triggerRadius: number;
  readonly approachX: number;
  readonly approachZ: number;
  readonly businessName?: string;
};

export type WalkTarget = {
  readonly x: number;
  readonly z: number;
  readonly onArriveInteract?: StoryInteractTarget;
};

export type OfficeWalkerState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  speed: number;
};

/** 室内可走区域边界（留出墙体厚度与开放边缘安全距，防止人物与自动寻路走出底板掉落）。 */
export const OFFICE_WALK_BOUNDS: Aabb2D = {
  minX: -7.5,
  maxX: 7.4,
  minZ: -4.4,
  maxZ: 5.2,
};

/** 360° 轨道视角限制：允许水平自由绕看，俯仰不转到底板下方，距离不穿墙也不远到看不清。 */
export const ORBIT_MIN_POLAR = Math.PI * 0.15;
export const ORBIT_MAX_POLAR = Math.PI * 0.46;
export const ORBIT_MIN_DISTANCE = 5.5;
export const ORBIT_MAX_DISTANCE = 28;
export const ORBIT_TARGET_BOUNDS: Aabb2D = {
  minX: -5.8,
  maxX: 5.8,
  minZ: -3.8,
  maxZ: 4.0,
};

/** 限制轨道注视点落在剖面地板范围内，避免跟随走动把镜头带出模型外。 */
export function clampOrbitTarget(
  x: number,
  z: number,
  bounds: Aabb2D = ORBIT_TARGET_BOUNDS,
): { readonly x: number; readonly z: number } {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, z)),
  };
}

export const PLAYER_RADIUS = 0.48;
export const OFFICE_SPAWN_X = 0.55;
export const OFFICE_SPAWN_Z = 4.05;

export const RECEPTION_POS = { x: 3.2, z: -1.7 } as const;
export const CEO_POS = { x: 2.55, z: -2.55 } as const;
export const COMPUTER_POS = {
  x: PROJECTS_MONITOR_SPEC.position[0],
  y: PROJECTS_MONITOR_SPEC.position[1],
  z: PROJECTS_MONITOR_SPEC.position[2],
} as const;
export const COFFEE_POS = { x: 6.45, z: 1.75 } as const;
export const GITHUB_WALL_POS = { x: -8.35, z: 0.25 } as const;
export const WINDOW_PLANT_POS = { x: -6.85, z: -4.1 } as const;
export const WHITEBOARD_POS = { x: -7.45, z: 3.4 } as const;
export const TROPHY_SHELF_POS = { x: 7.75, z: -2.3 } as const;
export const MEETING_TABLE_POS = { x: 0.25, z: -3.35 } as const;

const SEAT_OFFSET = 0.6;
const MIN_VISIBLE_SLOTS = 4;
const MAX_VISIBLE_SLOTS = 6;

export const DEFAULT_DESK_SLOTS: readonly BusinessDesk[] = [
  { x: -4.4, z: -1.6, rotationY: 1.32, color: '#12b5a6' },
  { x: -1.8, z: -0.4, rotationY: 1.28, color: '#7a5cff' },
  { x: -4.5, z: 1.7, rotationY: 1.36, color: '#2f6bff' },
  { x: -1.8, z: 2.3, rotationY: 1.24, color: '#f59e0b' },
  { x: -6.5, z: -1.6, rotationY: 1.32, color: '#ff6b5a' },
  { x: -6.5, z: 1.7, rotationY: 1.36, color: '#10b981' },
];

function validDesk(
  desk: BusinessDesk | undefined,
  fallback: BusinessDesk,
): BusinessDesk {
  if (!desk) return fallback;
  const ok =
    Number.isFinite(desk.x) &&
    Number.isFinite(desk.z) &&
    Number.isFinite(desk.rotationY) &&
    desk.color.length > 0;
  return ok ? desk : fallback;
}

function deskSlotId(index: number, business: Business | null): string {
  return business?.slotId ?? `desk-${index + 1}`;
}

function slotMatchesBusinessTarget(
  slot: OfficeDeskSlot,
  targetId: string,
): boolean {
  return slot.business?.id === targetId || slot.slotId === targetId;
}

/** 按业务列表生成 4–6 个工位槽位，缺省 desk 字段时回退到默认槽位，无业务的槽位保留为空。 */
export function resolveOfficeDesks(
  businesses: readonly Business[],
): readonly OfficeDeskSlot[] {
  const slotCount = Math.max(
    MIN_VISIBLE_SLOTS,
    Math.min(MAX_VISIBLE_SLOTS, businesses.length),
  );
  const slots: OfficeDeskSlot[] = [];
  for (let i = 0; i < slotCount; i++) {
    const fallback = DEFAULT_DESK_SLOTS[i] ?? DEFAULT_DESK_SLOTS[0];
    if (!fallback) continue;
    const biz = businesses[i] ?? null;
    const cfg = validDesk(biz?.desk, fallback);
    const ux = Math.sin(cfg.rotationY);
    const uz = Math.cos(cfg.rotationY);
    slots.push({
      slotIndex: i,
      slotId: deskSlotId(i, biz),
      x: cfg.x,
      z: cfg.z,
      rotationY: cfg.rotationY,
      color: cfg.color,
      seatX: cfg.x + ux * SEAT_OFFSET,
      seatZ: cfg.z + uz * SEAT_OFFSET,
      business: biz,
    });
  }
  return slots;
}

function deskObstacle(slot: OfficeDeskSlot): Aabb2D {
  const cos = Math.abs(Math.cos(slot.rotationY));
  const sin = Math.abs(Math.sin(slot.rotationY));
  const halfW = 0.96 * cos + 0.56 * sin;
  const halfD = 0.96 * sin + 0.56 * cos;
  const cx = (slot.x + slot.seatX) * 0.5;
  const cz = (slot.z + slot.seatZ) * 0.5;
  return {
    minX: cx - halfW - 0.12,
    maxX: cx + halfW + 0.12,
    minZ: cz - halfD - 0.12,
    maxZ: cz + halfD + 0.12,
  };
}

const STATIC_OBSTACLES: readonly Aabb2D[] = [
  // 前台与小码站立区
  { minX: 1.45, maxX: 4.95, minZ: -3.05, maxZ: -1.1 },
  // 居中圆桌
  { minX: -0.7, maxX: 1.2, minZ: -4.25, maxZ: -2.45 },
  // 右侧咖啡吧台
  { minX: 5.85, maxX: 7.4, minZ: 0.45, maxZ: 3.05 },
  // 右后方书架/展示架
  { minX: 7.1, maxX: 8.4, minZ: -3.5, maxZ: -1.1 },
  // 窗边绿植角
  { minX: -7.6, maxX: -6.1, minZ: -4.85, maxZ: -3.35 },
  // 左后玻璃白板
  { minX: -8.1, maxX: -6.9, minZ: 2.35, maxZ: 4.45 },
];

export function buildOfficeObstacles(
  desks: readonly OfficeDeskSlot[],
): readonly Aabb2D[] {
  return [...desks.map(deskObstacle), ...STATIC_OBSTACLES];
}

function pushOutOfBox(
  x: number,
  z: number,
  radius: number,
  box: Aabb2D,
): readonly [number, number] {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return [x, z];

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return [x + (dx / dist) * push, z + (dz / dist) * push];
  }
  // 圆心在包围盒内部时，沿最近边推出。
  const toLeft = Math.abs(x - box.minX);
  const toRight = Math.abs(box.maxX - x);
  const toTop = Math.abs(z - box.minZ);
  const toBottom = Math.abs(box.maxZ - z);
  const minPen = Math.min(toLeft, toRight, toTop, toBottom);
  if (minPen === toLeft) return [box.minX - radius, z];
  if (minPen === toRight) return [box.maxX + radius, z];
  if (minPen === toTop) return [x, box.minZ - radius];
  return [x, box.maxZ + radius];
}

/** 对圆形访客做多轮 AABB 碰撞与房间边界约束，保证不穿墙也不穿家具。 */
export function resolveOfficeCollision(
  x: number,
  z: number,
  radius: number,
  obstacles: readonly Aabb2D[],
  bounds: Aabb2D = OFFICE_WALK_BOUNDS,
): { readonly x: number; readonly z: number } {
  let rx = x;
  let rz = z;
  for (let pass = 0; pass < 2; pass++) {
    for (const box of obstacles) {
      [rx, rz] = pushOutOfBox(rx, rz, radius, box);
    }
    rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, rx));
    rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, rz));
  }
  return { x: rx, z: rz };
}

export function buildOfficeInteractables(
  desks: readonly OfficeDeskSlot[],
): readonly OfficeInteractablePoint[] {
  const items: OfficeInteractablePoint[] = [];
  for (const slot of desks) {
    if (!slot.business) continue;
    const ux = Math.sin(slot.rotationY);
    const uz = Math.cos(slot.rotationY);
    items.push({
      id: `business:${slot.business.id}`,
      kind: 'business',
      x: slot.seatX,
      z: slot.seatZ,
      triggerRadius: 2.25,
      approachX: slot.seatX + ux * 1.15,
      approachZ: slot.seatZ + uz * 1.15,
      businessName: slot.business.name,
    });
  }
  items.push(
    {
      id: 'frontdesk',
      kind: 'frontdesk',
      x: RECEPTION_POS.x - 0.6,
      z: RECEPTION_POS.z + 0.55,
      triggerRadius: 2.2,
      approachX: 2.55,
      approachZ: 0.1,
    },
    {
      id: 'computer',
      kind: 'computer',
      x: COMPUTER_POS.x,
      z: COMPUTER_POS.z + 0.55,
      triggerRadius: 1.9,
      approachX: 4.1,
      approachZ: 0.05,
    },
    {
      id: 'coffee',
      kind: 'coffee',
      x: COFFEE_POS.x - 0.5,
      z: COFFEE_POS.z,
      triggerRadius: 2.1,
      approachX: 4.95,
      approachZ: 1.75,
    },
    {
      id: 'easter:github-wall',
      kind: 'easter',
      x: GITHUB_WALL_POS.x + 1.0,
      z: GITHUB_WALL_POS.z,
      triggerRadius: 2.25,
      approachX: -6.35,
      approachZ: 0.25,
    },
    {
      id: 'easter:window-plant',
      kind: 'easter',
      x: WINDOW_PLANT_POS.x + 0.5,
      z: WINDOW_PLANT_POS.z + 0.65,
      triggerRadius: 2.05,
      approachX: -5.65,
      approachZ: -2.95,
    },
    {
      id: 'easter:whiteboard',
      kind: 'easter',
      x: WHITEBOARD_POS.x + 0.7,
      z: WHITEBOARD_POS.z,
      triggerRadius: 2.15,
      approachX: -6.1,
      approachZ: 3.4,
    },
    {
      id: 'easter:trophy-shelf',
      kind: 'easter',
      x: TROPHY_SHELF_POS.x - 0.8,
      z: TROPHY_SHELF_POS.z,
      triggerRadius: 2.1,
      approachX: 6.15,
      approachZ: -2.3,
    },
  );
  return items;
}

export function findNearestInteractable(
  x: number,
  z: number,
  interactables: readonly OfficeInteractablePoint[],
): OfficeInteractablePoint | null {
  let best: OfficeInteractablePoint | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const item of interactables) {
    const dx = x - item.x;
    const dz = z - item.z;
    const distSq = dx * dx + dz * dz;
    if (
      distSq <= item.triggerRadius * item.triggerRadius &&
      distSq < bestDistSq
    ) {
      best = item;
      bestDistSq = distSq;
    }
  }
  return best;
}

export type OfficeBeaconSpec = {
  readonly id: StoryInteractTarget;
  readonly position: Vec3Tuple;
  readonly color: string;
};

const STATIC_BEACON_ANCHORS: Readonly<
  Partial<Record<StoryInteractTarget, { position: Vec3Tuple; color: string }>>
> = {
  frontdesk: { position: [CEO_POS.x, 2.15, CEO_POS.z], color: '#ff6b5a' },
  computer: {
    position: [COMPUTER_POS.x, COMPUTER_POS.y + 0.88, COMPUTER_POS.z],
    color: '#38bdf8',
  },
  coffee: {
    position: [COFFEE_POS.x - 0.15, 1.72, COFFEE_POS.z + 0.15],
    color: '#fbbf24',
  },
  'easter:github-wall': {
    position: [GITHUB_WALL_POS.x + 0.28, 3.28, GITHUB_WALL_POS.z],
    color: '#12b5a6',
  },
  'easter:window-plant': {
    position: [WINDOW_PLANT_POS.x, 1.65, WINDOW_PLANT_POS.z],
    color: '#34d399',
  },
  'easter:whiteboard': {
    position: [WHITEBOARD_POS.x + 0.2, 2.25, WHITEBOARD_POS.z],
    color: '#60a5fa',
  },
  'easter:trophy-shelf': {
    position: [TROPHY_SHELF_POS.x - 0.25, 2.4, TROPHY_SHELF_POS.z],
    color: '#ffc233',
  },
};

/** 返回办公室内全部可交互物的 3D 提示光点与标签锚点坐标。 */
export function buildOfficeBeacons(
  desks: readonly OfficeDeskSlot[],
): readonly OfficeBeaconSpec[] {
  const list: OfficeBeaconSpec[] = [];
  for (const slot of desks) {
    if (!slot.business) continue;
    list.push({
      id: `business:${slot.business.id}`,
      position: [slot.x, 1.92, slot.z],
      color: slot.color,
    });
  }
  for (const [id, spec] of Object.entries(STATIC_BEACON_ANCHORS)) {
    if (!spec) continue;
    list.push({
      id: id as StoryInteractTarget,
      position: spec.position,
      color: spec.color,
    });
  }
  return list;
}

/** 按目标 ID 查询对应 3D 锚点坐标（供场景内标签投影使用）。 */
export function interactableAnchor3D(
  target: StoryInteractTarget,
  desks: readonly OfficeDeskSlot[],
): Vec3Tuple | null {
  if (target.startsWith('business:')) {
    const bizId = target.slice('business:'.length);
    const slot = desks.find((d) => slotMatchesBusinessTarget(d, bizId));
    return slot ? [slot.x, 1.92, slot.z] : null;
  }
  return STATIC_BEACON_ANCHORS[target]?.position ?? null;
}

export function createInitialWalker(): OfficeWalkerState {
  return {
    x: OFFICE_SPAWN_X,
    z: OFFICE_SPAWN_Z,
    vx: 0,
    vz: 0,
    yaw: 0,
    speed: 0,
  };
}

/** 清零访客的残留步行速度分量与速率，保留当前位置与朝向。 */
export function stopOfficeWalker(state: OfficeWalkerState): void {
  state.vx = 0;
  state.vz = 0;
  state.speed = 0;
}

const WALK_MAX_SPEED = 4.6;
const WALK_ACCEL = 22;
const WALK_DRAG = 8.5;
const AUTO_WALK_ARRIVE = 0.28;

function computeDesiredMove(
  state: OfficeWalkerState,
  input: WalkInput,
  walkTarget: WalkTarget | null,
): { mx: number; mz: number; arrived: boolean } {
  const len = Math.hypot(input.moveX, input.moveZ);
  if (len > 0.05) {
    const scale = len > 1 ? 1 / len : 1;
    const cos = Math.cos(state.yaw);
    const sin = Math.sin(state.yaw);
    const localX = input.moveX * scale;
    const localZ = input.moveZ * scale;
    return {
      mx: localX * cos + localZ * sin,
      mz: -localX * sin + localZ * cos,
      arrived: false,
    };
  }
  if (!walkTarget) return { mx: 0, mz: 0, arrived: false };
  const dx = walkTarget.x - state.x;
  const dz = walkTarget.z - state.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= AUTO_WALK_ARRIVE) return { mx: 0, mz: 0, arrived: true };
  const factor = Math.min(1, dist / 0.9);
  return {
    mx: (dx / dist) * factor,
    mz: (dz / dist) * factor,
    arrived: false,
  };
}

/** 单步更新办公室访客步行状态，返回是否已抵达自动寻路目标。 */
export function stepOfficeWalker(
  state: OfficeWalkerState,
  input: WalkInput,
  walkTarget: WalkTarget | null,
  deltaSeconds: number,
  obstacles: readonly Aabb2D[],
): { readonly arrived: boolean } {
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
  if (dt <= 0) return { arrived: false };

  const { mx, mz, arrived } = computeDesiredMove(state, input, walkTarget);
  state.vx += mx * WALK_ACCEL * dt;
  state.vz += mz * WALK_ACCEL * dt;

  const damp = Math.exp(-WALK_DRAG * dt);
  state.vx *= damp;
  state.vz *= damp;

  const speed = Math.hypot(state.vx, state.vz);
  if (speed > WALK_MAX_SPEED) {
    const ratio = WALK_MAX_SPEED / speed;
    state.vx *= ratio;
    state.vz *= ratio;
  } else if (speed < 0.015 && mx === 0 && mz === 0) {
    state.vx = 0;
    state.vz = 0;
  }

  const next = resolveOfficeCollision(
    state.x + state.vx * dt,
    state.z + state.vz * dt,
    PLAYER_RADIUS,
    obstacles,
  );
  state.x = next.x;
  state.z = next.z;
  state.speed = Math.hypot(state.vx, state.vz);
  return { arrived };
}

type PresetFraming = {
  /** 宽屏（横屏桌面）机位。 */
  readonly wide: CameraPose;
  /** 竖屏手机机位：换一个更纵深的方向，让横向排开的目标在窄画面里前后排开。 */
  readonly tall: CameraPose;
};

/** 固定镜头模式下三组预设机位的宽屏与竖屏两端。 */
export const OFFICE_CAMERA_PRESETS: Readonly<
  Record<CameraPresetId, PresetFraming>
> = {
  overview: {
    // 斜俯剖面模型默认机位：同时看到后侧落地窗墙、左侧青绿墙与右前开放面外的夜景城市。
    wide: {
      position: [11.4, 8.8, 11.8],
      lookAt: [0.0, 0.9, -0.35],
      fov: 42,
    },
    tall: {
      position: [12.6, 10.6, 13.0],
      lookAt: [0.2, 0.85, -0.4],
      fov: 64,
    },
  },
  desks: {
    wide: {
      position: [1.35, 2.35, 3.85],
      lookAt: [-3.2, 0.95, 0.05],
      fov: 41,
    },
    tall: {
      position: [2.6, 3.5, 3.1],
      lookAt: [-1.85, 0.95, -0.3],
      fov: 46,
    },
  },
  reception: {
    // 机位后拉、注视点抬高左移：前台、电脑、咖啡机与悬挂招牌完整入画。
    wide: {
      position: [0.6, 2.5, 5.3],
      lookAt: [3.95, 1.55, -0.9],
      fov: 50,
    },
    tall: {
      position: [3.4, 3.2, 4.5],
      lookAt: [3.1, 1.65, -1.29],
      fov: 58,
    },
  },
};

/** 纵横比不高于此值时完全使用竖屏机位。 */
export const FRAMING_TALL_ASPECT = 0.62;
/** 纵横比不低于此值时完全使用宽屏机位。 */
export const FRAMING_WIDE_ASPECT = 1.2;

/** 宽屏与竖屏下为角落图标与机位条留出的安全边距比例。 */
const WIDE_INSETS: FrameInsets = { top: 0.06, bottom: 0.1, side: 0.02 };
const TALL_INSETS: FrameInsets = { top: 0.08, bottom: 0.14, side: 0.03 };
const FIT_LIMITS = { maxFov: 80, maxDolly: 1.35 } as const;

/** 按纵横比在宽屏与竖屏之间取画面可用区域。 */
export function frameInsetsFor(aspect: number): FrameInsets {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const span = FRAMING_WIDE_ASPECT - FRAMING_TALL_ASPECT;
  const t = Math.max(0, Math.min(1, (FRAMING_WIDE_ASPECT - safeAspect) / span));
  return {
    top: WIDE_INSETS.top + (TALL_INSETS.top - WIDE_INSETS.top) * t,
    bottom: WIDE_INSETS.bottom + (TALL_INSETS.bottom - WIDE_INSETS.bottom) * t,
    side: WIDE_INSETS.side + (TALL_INSETS.side - WIDE_INSETS.side) * t,
  };
}

/** 工位上需要完整入画的部分：屏幕、人偶头部与身体、桌子两端。 */
export function deskFrameTargets(slot: OfficeDeskSlot): FrameTarget[] {
  const ux = Math.sin(slot.rotationY);
  const uz = Math.cos(slot.rotationY);
  const lx = Math.cos(slot.rotationY);
  const lz = -Math.sin(slot.rotationY);
  return [
    { center: [slot.x - 0.26 * ux, 1.07, slot.z - 0.26 * uz], radius: 0.42 },
    { center: [slot.x + 0.6 * ux, 1.3, slot.z + 0.6 * uz], radius: 0.3 },
    { center: [slot.x + 0.75 * ux, 0.6, slot.z + 0.75 * uz], radius: 0.5 },
    { center: [slot.x + 0.96 * lx, 0.76, slot.z + 0.96 * lz], radius: 0.12 },
    { center: [slot.x - 0.96 * lx, 0.76, slot.z - 0.96 * lz], radius: 0.12 },
  ];
}

/** 前台接待员小码（头与躯干）与前台电脑。 */
export const RECEPTION_FRAME_TARGETS: readonly FrameTarget[] = [
  { center: [CEO_POS.x, 1.75, CEO_POS.z], radius: 0.3 },
  { center: [CEO_POS.x, 0.95, CEO_POS.z], radius: 0.45 },
  {
    center: [COMPUTER_POS.x, COMPUTER_POS.y + 0.39, COMPUTER_POS.z],
    radius: 0.5,
  },
];

/** 前台桌两端。 */
const FRONT_DESK_FRAME_TARGETS: readonly FrameTarget[] = [
  { center: [RECEPTION_POS.x - 1.6, 0.9, RECEPTION_POS.z + 0.15], radius: 0.3 },
  { center: [RECEPTION_POS.x + 1.6, 0.9, RECEPTION_POS.z + 0.15], radius: 0.3 },
];

function staffedDesks(desks: readonly OfficeDeskSlot[]): OfficeDeskSlot[] {
  const staffed = desks.filter((d) => d.business !== null);
  return staffed.length > 0 ? staffed : desks.slice(0, 2);
}

/** 每个预设机位必须完整入画的目标。 */
export function presetFrameTargets(
  preset: CameraPresetId,
  desks: readonly OfficeDeskSlot[],
): FrameTarget[] {
  const deskTargets = staffedDesks(desks).flatMap(deskFrameTargets);
  if (preset === 'desks') return deskTargets;
  if (preset === 'reception') return [...RECEPTION_FRAME_TARGETS];
  return [
    ...deskTargets,
    ...RECEPTION_FRAME_TARGETS,
    ...FRONT_DESK_FRAME_TARGETS,
  ];
}

/**
 * 固定机位：按纵横比在宽屏与竖屏机位之间过渡，再放宽视场角或沿视线拉远，
 * 保证该机位的目标完整落在页头与底部控件之间。
 */
export function computeOfficePresetPose(
  preset: CameraPresetId,
  aspect: number,
  desks: readonly OfficeDeskSlot[],
): CameraPose {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const framing = OFFICE_CAMERA_PRESETS[preset];
  const base = blendPose(
    framing.wide,
    framing.tall,
    safeAspect,
    FRAMING_TALL_ASPECT,
    FRAMING_WIDE_ASPECT,
  );
  return fitPoseToTargets(
    base,
    safeAspect,
    presetFrameTargets(preset, desks),
    frameInsetsFor(safeAspect),
    FIT_LIMITS,
  );
}

/** 首页工位主屏直播画面的办公室俯瞰视角。 */
export const OFFICE_LIVE_FEED_CAMERA: CameraPose = {
  position: [-1.1, 3.15, 5.95],
  lookAt: [0.2, 1.05, -1.35],
  fov: 44,
};

/**
 * 窄屏对话时底部抽屉盖住画面下方约 64%，小码要落在页头与抽屉之间。
 * 这是画面归一化纵坐标（上为 1）里的可见带。
 */
export const CHAT_DRAWER_VISIBLE_BAND = { top: 0.8, bottom: 0.39 } as const;

/**
 * 对话面板切为底部抽屉的最大视口宽度（CSS 像素）。
 * 与 web/app/app.css 的 `@media (max-width: 760px)` 窄屏断点保持一致。
 */
export const CHAT_DRAWER_MAX_WIDTH = 760;

/** 视口宽度是否落入底部抽屉布局（对应 web/app/app.css 的 `@media (max-width: 760px)`）。 */
export function isChatDrawerLayout(viewportWidth: number): boolean {
  return (
    Number.isFinite(viewportWidth) &&
    viewportWidth > 0 &&
    viewportWidth <= CHAT_DRAWER_MAX_WIDTH
  );
}

const CHAT_SIDEBAR_BASE_FOV = 38;
const CHAT_SIDEBAR_MAX_FOV = 64;
const CHAT_SIDEBAR_OFFSET_REF_ASPECT = 1.45;
const CHAT_SIDEBAR_FOV_REF_ASPECT = 1.15;
const CHAT_SIDEBAR_BASE_HALF_TAN_V = Math.tan(
  (CHAT_SIDEBAR_BASE_FOV * 0.5 * Math.PI) / 180,
);

/**
 * stage=chat 时的前台推近机位：
 * - 底部抽屉布局（视口宽度 ≤ 760px）压低注视点并拉远，让小码露在抽屉上方；
 * - 侧栏布局（视口宽度 > 760px）把注视点右偏为右侧 2D 对话面板留出左侧空间，
 *   竖屏平板等较窄侧栏视口同步缩放横向偏移并放宽视场角，避免小码被左边缘裁切。
 */
export function computeChatCameraPose(
  aspect: number,
  viewportWidth: number,
): CameraPose {
  if (isChatDrawerLayout(viewportWidth)) {
    return {
      position: [CEO_POS.x + 0.05, 2.25, 2.2],
      lookAt: [CEO_POS.x, -0.3, CEO_POS.z],
      fov: 64,
    };
  }
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const offsetScale = Math.min(1, safeAspect / CHAT_SIDEBAR_OFFSET_REF_ASPECT);
  const minTanV =
    (CHAT_SIDEBAR_BASE_HALF_TAN_V * CHAT_SIDEBAR_FOV_REF_ASPECT) / safeAspect;
  const minFov = (2 * Math.atan(minTanV) * 180) / Math.PI;
  const fov = Math.min(
    CHAT_SIDEBAR_MAX_FOV,
    Math.max(CHAT_SIDEBAR_BASE_FOV, minFov),
  );
  return {
    position: [CEO_POS.x + 0.65 * offsetScale, 1.56, 0.15],
    lookAt: [CEO_POS.x + 0.88 * offsetScale, 1.32, CEO_POS.z],
    fov,
  };
}

/** 相机位置与注视点收敛阈值（曼哈顿总差，米），与阻尼吸附阈值共用。 */
export const CAMERA_SETTLE_POS_EPS = 0.01;
/** 相机视场角收敛阈值（度），与阻尼吸附阈值共用。 */
export const CAMERA_SETTLE_FOV_EPS = 0.05;

function cameraPoseDistance(a: CameraPose, b: CameraPose): number {
  return (
    Math.abs(a.position[0] - b.position[0]) +
    Math.abs(a.position[1] - b.position[1]) +
    Math.abs(a.position[2] - b.position[2]) +
    Math.abs(a.lookAt[0] - b.lookAt[0]) +
    Math.abs(a.lookAt[1] - b.lookAt[1]) +
    Math.abs(a.lookAt[2] - b.lookAt[2])
  );
}

/** 相机位置、注视点与视场角是否都已落入目标机位的收敛阈值内。 */
export function isCameraPoseSettled(
  current: CameraPose,
  target: CameraPose,
): boolean {
  return (
    cameraPoseDistance(current, target) <= CAMERA_SETTLE_POS_EPS &&
    Math.abs(current.fov - target.fov) <= CAMERA_SETTLE_FOV_EPS
  );
}

/**
 * 单步阻尼推进相机机位：接近目标且落入收敛阈值时直接吸附到目标值，
 * 保证按需渲染档位在镜头静止后停止 invalidate。
 */
export function stepCameraPose(
  current: CameraPose,
  target: CameraPose,
  lambda: number,
  dt: number,
): {
  readonly pose: CameraPose;
  readonly fovChanged: boolean;
  readonly settled: boolean;
} {
  const alpha = 1 - Math.exp(-lambda * Math.max(0, dt));
  const rawPos: Vec3Tuple = [
    current.position[0] + (target.position[0] - current.position[0]) * alpha,
    current.position[1] + (target.position[1] - current.position[1]) * alpha,
    current.position[2] + (target.position[2] - current.position[2]) * alpha,
  ];
  const rawLookAt: Vec3Tuple = [
    current.lookAt[0] + (target.lookAt[0] - current.lookAt[0]) * alpha,
    current.lookAt[1] + (target.lookAt[1] - current.lookAt[1]) * alpha,
    current.lookAt[2] + (target.lookAt[2] - current.lookAt[2]) * alpha,
  ];
  const rawFov = current.fov + (target.fov - current.fov) * alpha;

  const rawPose: CameraPose = {
    position: rawPos,
    lookAt: rawLookAt,
    fov: rawFov,
  };
  const posSettled =
    cameraPoseDistance(rawPose, target) <= CAMERA_SETTLE_POS_EPS;
  const fovSettled = Math.abs(rawFov - target.fov) <= CAMERA_SETTLE_FOV_EPS;

  const pose: CameraPose = {
    position: posSettled ? target.position : rawPos,
    lookAt: posSettled ? target.lookAt : rawLookAt,
    fov: fovSettled ? target.fov : rawFov,
  };
  return {
    pose,
    fovChanged: pose.fov !== current.fov,
    settled: isCameraPoseSettled(pose, target),
  };
}

/** stage=projects 时的默认宽屏前台旁电脑正对推近机位（随纵横比自适应见 computeProjectsCameraPose）。 */
export const PROJECTS_CAMERA_POSE: CameraPose = computeProjectsCameraPose(1.6);

/** 跟随相机在竖屏上至少保留的横向半视场角正切，出生点看得到完整的前台。 */
export const FOLLOW_MIN_HALF_TAN_H = 0.5;
const FOLLOW_MAX_FOV = 92;

/**
 * 自由模式默认剖面斜俯机位：同时呈现两面室内墙、家具布局与开放面外的夜景城市；
 * 窄屏自动拉远并放宽视场角，确保完整模型与核心区域都在视野内。
 */
export function computeFreeFollowPose(
  walker: OfficeWalkerState,
  aspect: number,
): CameraPose {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const base = blendPose(
    OFFICE_CAMERA_PRESETS.overview.wide,
    OFFICE_CAMERA_PRESETS.overview.tall,
    safeAspect,
    FRAMING_TALL_ASPECT,
    FRAMING_WIDE_ASPECT,
  );
  const dx = (walker.x - OFFICE_SPAWN_X) * 0.55;
  const dz = (walker.z - OFFICE_SPAWN_Z) * 0.55;
  const target = clampOrbitTarget(base.lookAt[0] + dx, base.lookAt[2] + dz);
  const shiftX = target.x - base.lookAt[0];
  const shiftZ = target.z - base.lookAt[2];
  const minTanV = FOLLOW_MIN_HALF_TAN_H / safeAspect;
  const minFov = (2 * Math.atan(minTanV) * 180) / Math.PI;
  const fov = Math.min(FOLLOW_MAX_FOV, Math.max(base.fov, minFov));
  return {
    position: [
      base.position[0] + shiftX,
      base.position[1],
      base.position[2] + shiftZ,
    ],
    lookAt: [target.x, base.lookAt[1], target.z],
    fov,
  };
}

/** 业务工位聚焦辅助机位（当外部 focus 指向某业务时供固定模式使用）。 */
export function computeBusinessFocusPose(slot: OfficeDeskSlot): CameraPose {
  const ux = Math.sin(slot.rotationY);
  const uz = Math.cos(slot.rotationY);
  return {
    position: [
      slot.seatX + ux * 2.15 + uz * 0.65,
      1.82,
      slot.seatZ + uz * 2.15 - ux * 0.65,
    ],
    lookAt: [slot.x + ux * 0.2, 1.02, slot.z + uz * 0.2],
    fov: 39,
  };
}
