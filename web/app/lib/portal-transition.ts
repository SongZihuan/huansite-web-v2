/**
 * 依赖输入：钻屏进度（0–1）、起始工位机位、视口纵横比、性能/减少动态标志与办公室目标机位。
 * 目标输出：主屏穿屏推进的相机轨迹、直播覆盖层与办公室实景交叉淡化权重、细光边强度，
 *   以及进入办公室时的起始机位选择（主屏直播机位 vs 目标机位）与拉回插值纯函数。
 * 任务边界：纯数值与状态判定，不依赖 React、DOM 或 Three.js。
 */
import {
  type CameraPose,
  OFFICE_LIVE_FEED_CAMERA,
  type StoryStage,
  type Vec3Tuple,
} from './story-office-layout.ts';
import { easeOutCubic } from './studio-framing.ts';

/** 工位主屏在世界坐标系中的物理尺寸与平面位置（与 story-desk-scene 中主屏网格一致）。 */
export const MAIN_SCREEN_WIDTH = 1.26;
export const MAIN_SCREEN_HEIGHT = 0.72;
export const MAIN_MONITOR_Z = -0.36;
export const MAIN_SCREEN_Z = -0.333;
export const MAIN_SCREEN_CENTER: Vec3Tuple = [0, 0.56, MAIN_SCREEN_Z];

/** 穿屏推进终点：位于主屏平面（z=-0.333）与显示器背板（z=-0.36）之后。 */
export const PORTAL_PASS_THROUGH_END_POS: Vec3Tuple = [0, 0.56, -0.44];
export const PORTAL_PASS_THROUGH_LOOK: Vec3Tuple = [0, 0.56, -1.8];

/** 硬件 3D 穿屏推进时长（秒）。 */
export const PORTAL_PASS_THROUGH_DURATION_S = 1.05;
/** 软件渲染轻量钻屏过渡时长（毫秒）。 */
export const PORTAL_SOFTWARE_DURATION_MS = 520;
/** 穿过主屏抵达办公室后，从直播机位拉回正常机位的时长（秒）。 */
export const OFFICE_ARRIVAL_PULLBACK_DURATION_S = 1.1;

/** 交叉淡化结束时相机距主屏平面的最小安全距离（米），大于相机 near=0.1 避免近裁切露黑。 */
export const PORTAL_FADE_END_DISTANCE = 0.36;
const PORTAL_MAX_LOCKED_FOV = 86;
const LIVE_FEED_HALF_TAN_V = Math.tan(
  (OFFICE_LIVE_FEED_CAMERA.fov * 0.5 * Math.PI) / 180,
);

export type PortalMode = 'pass_through' | 'lightweight' | 'instant';
export type OfficeEntrySource = 'portal' | 'direct';

export type PortalPassThroughInput = {
  readonly rawProgress: number;
  readonly fromPos: Vec3Tuple;
  readonly fromLook: Vec3Tuple;
  readonly fromFov: number;
  readonly aspect: number;
};

export type PortalPassThroughFrame = {
  readonly cameraPos: Vec3Tuple;
  readonly cameraLook: Vec3Tuple;
  readonly cameraFov: number;
  /** 主屏 LIVE 标签与底部提示条的不透明度（推进初期淡出）。 */
  readonly liveOverlayOpacity: number;
  /** 全视口实时办公室画面的交叉淡化权重（0–1）。 */
  readonly officeFeedOpacity: number;
  /** 穿过屏幕瞬间边缘微光强度（0–1，穿屏前后均为 0）。 */
  readonly edgeGlowOpacity: number;
  /** 相机是否已越过主屏表面平面（z < MAIN_SCREEN_Z）。 */
  readonly passedScreenPlane: boolean;
};

export type OfficeInitialCameraPlan = {
  readonly startPose: CameraPose;
  readonly animatePullback: boolean;
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** 根据减少动态偏好与软件渲染标记决定钻屏过渡模式。 */
export function resolvePortalMode(params: {
  readonly lightweight: boolean;
  readonly reducedMotion: boolean;
}): PortalMode {
  if (params.reducedMotion) return 'instant';
  if (params.lightweight) return 'lightweight';
  return 'pass_through';
}

/**
 * 计算主屏在视口中刚好与 OFFICE_LIVE_FEED_CAMERA（fov=44°）等比对齐时的相机距屏距离（米）。
 * 常规纵横比（aspect <= 1.75，含桌面 16:10 与手机竖屏）按屏幕高度 0.72m 对齐，
 * 超宽屏按屏幕宽度 1.26m 对齐以确保边框完整移出视野。
 */
export function computeScreenMatchDistance(aspect: number): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const verticalDist = (MAIN_SCREEN_HEIGHT * 0.5) / LIVE_FEED_HALF_TAN_V;
  const horizontalDist =
    (MAIN_SCREEN_WIDTH * 0.5) / (LIVE_FEED_HALF_TAN_V * safeAspect);
  return Math.min(verticalDist, horizontalDist);
}

/**
 * 计算钻屏推进某一进度点的相机位姿与交叉淡化参数：
 * - x、y 与注视点提前对准主屏中心，保证竖屏偏置机位在贴近屏幕前已正对画面；
 * - z 沿平滑加速曲线一直推进到主屏平面之后（z=-0.48 < -0.36），不停在屏前；
 * - 在距屏约 1:1 对齐距离到近裁切安全距之间将画面交叉淡化至实时办公室画面。
 */
export function evaluatePortalPassThrough(
  input: PortalPassThroughInput,
): PortalPassThroughFrame {
  const t = clamp01(input.rawProgress);
  const moveZ = 0.25 * t + 0.75 * t * t;
  const alignT = easeOutCubic(Math.min(1, t / 0.62));

  const camX = lerp(input.fromPos[0], PORTAL_PASS_THROUGH_END_POS[0], alignT);
  const camY = lerp(input.fromPos[1], PORTAL_PASS_THROUGH_END_POS[1], alignT);
  const camZ = lerp(input.fromPos[2], PORTAL_PASS_THROUGH_END_POS[2], moveZ);

  const lookX = lerp(input.fromLook[0], PORTAL_PASS_THROUGH_LOOK[0], alignT);
  const lookY = lerp(input.fromLook[1], PORTAL_PASS_THROUGH_LOOK[1], alignT);
  const lookZ = lerp(input.fromLook[2], PORTAL_PASS_THROUGH_LOOK[2], alignT);

  const matchDist = computeScreenMatchDistance(input.aspect);
  const distToScreen = camZ - MAIN_SCREEN_Z;
  const fadeStartDist = matchDist * 1.02;
  const fadeEndDist = Math.max(PORTAL_FADE_END_DISTANCE, matchDist * 0.42);
  const liveFov = OFFICE_LIVE_FEED_CAMERA.fov;
  const baseFov = lerp(input.fromFov, liveFov, alignT);
  // 相机进入 1:1 对齐距离后同步放宽视场角，使 d * tan(fov/2) 锁死在主屏半高 0.36m，
  // 从而让主屏直播与全视口实时办公室在交叉淡化全程像素级对齐、不出现重影缩放差。
  let cameraFov = baseFov;
  if (distToScreen < matchDist) {
    const clampedDist = Math.max(fadeEndDist, distToScreen);
    const lockedFov =
      (2 * Math.atan((MAIN_SCREEN_HEIGHT * 0.5) / clampedDist) * 180) / Math.PI;
    cameraFov = Math.min(PORTAL_MAX_LOCKED_FOV, Math.max(baseFov, lockedFov));
  }

  const fadeRaw =
    fadeStartDist > fadeEndDist
      ? clamp01((fadeStartDist - distToScreen) / (fadeStartDist - fadeEndDist))
      : 1;
  const officeFeedOpacity = t >= 1 ? 1 : smoothstep01(fadeRaw);
  const liveOverlayOpacity = 1 - smoothstep01(t / 0.28);
  const edgeGlowOpacity = 4 * officeFeedOpacity * (1 - officeFeedOpacity);

  return {
    cameraPos: [camX, camY, camZ],
    cameraLook: [lookX, lookY, lookZ],
    cameraFov,
    liveOverlayOpacity,
    officeFeedOpacity,
    edgeGlowOpacity,
    passedScreenPlane: camZ < MAIN_SCREEN_Z,
  };
}

/** 决定办公室场景激活首帧的起始机位：仅硬件 3D 穿屏进入大厅时从主屏直播机位起步并拉回。 */
export function resolveOfficeInitialCamera(params: {
  readonly entrySource: OfficeEntrySource;
  readonly stage: StoryStage;
  readonly targetPose: CameraPose;
  readonly lightweight: boolean;
  readonly reducedMotion: boolean;
}): OfficeInitialCameraPlan {
  const shouldPullback =
    params.entrySource === 'portal' &&
    params.stage === 'office' &&
    !params.lightweight &&
    !params.reducedMotion;
  if (shouldPullback) {
    return {
      startPose: OFFICE_LIVE_FEED_CAMERA,
      animatePullback: true,
    };
  }
  return {
    startPose: params.targetPose,
    animatePullback: false,
  };
}

/** 计算办公室穿屏落地后从直播机位拉回正常机位的单帧插值位姿。 */
export function evaluateArrivalPullback(
  fromPose: CameraPose,
  targetPose: CameraPose,
  rawProgress: number,
): { readonly pose: CameraPose; readonly done: boolean } {
  const t = clamp01(rawProgress);
  if (t <= 0) return { pose: fromPose, done: false };
  if (t >= 1) return { pose: targetPose, done: true };
  const e = easeOutCubic(t);
  return {
    pose: {
      position: [
        lerp(fromPose.position[0], targetPose.position[0], e),
        lerp(fromPose.position[1], targetPose.position[1], e),
        lerp(fromPose.position[2], targetPose.position[2], e),
      ],
      lookAt: [
        lerp(fromPose.lookAt[0], targetPose.lookAt[0], e),
        lerp(fromPose.lookAt[1], targetPose.lookAt[1], e),
        lerp(fromPose.lookAt[2], targetPose.lookAt[2], e),
      ],
      fov: lerp(fromPose.fov, targetPose.fov, e),
    },
    done: false,
  };
}
