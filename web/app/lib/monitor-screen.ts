/**
 * 依赖输入：项目电脑 3D 显示器几何规格、视口宽高与纵横比、当前相机位姿及屏幕四角投影坐标。
 * 目标输出：项目电脑屏幕世界坐标四角、正对屏幕的自适应推近机位（含窄屏竖屏近距取景）、
 *   屏幕在视口中的整数像素矩形（含超宽裁切判定）、镜头推近淡入进度、零重排 DOM 样式参数，
 *   以及嵌入态项目面板的隐藏判定（inert / aria-hidden）。
 * 任务边界：纯几何与数值计算，不依赖 React、DOM 或 Three.js。
 */
import {
  type FramedPose,
  projectToFrame,
  type Vec3,
} from './office-framing.ts';

export type MonitorScreenSpec = {
  readonly position: Vec3;
  readonly rotationY: number;
  readonly bezelLocalCenter: Vec3;
  readonly bezelWidth: number;
  readonly bezelHeight: number;
  readonly bezelDepth: number;
  readonly screenLocalCenter: Vec3;
  readonly screenWidth: number;
  readonly screenHeight: number;
};

export type MonitorScreenGeometry = {
  readonly center: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly normal: Vec3;
  /** 屏幕四角世界坐标，顺序为：左上、右上、右下、左下。 */
  readonly corners: readonly [Vec3, Vec3, Vec3, Vec3];
};

export type ProjectedMonitorCorner = {
  readonly ndcX: number;
  readonly ndcY: number;
  readonly ndcZ: number;
  readonly inFront?: boolean;
};

export type MonitorOverlayRect = {
  readonly visible: boolean;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly rawWidth: number;
  readonly rawHeight: number;
  readonly croppedX: boolean;
  readonly croppedY: boolean;
};

export type MonitorOverlayStyle = {
  readonly visible: boolean;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly opacity: number;
  readonly interactive: boolean;
  readonly croppedX: boolean;
  readonly transform: string;
};

export type MonitorPanelPhase = 'loading' | 'live' | 'fallback';

export type MonitorPanelHiddenInput = {
  readonly phase: MonitorPanelPhase;
  readonly monitorInteractive: boolean;
  readonly closing: boolean;
};

/**
 * 判断项目电脑面板当前是否处于不可见/不可交互态，供外层同步 inert 与 aria-hidden：
 * - fallback 静态降级态回退为常规可见面板，始终可聚焦可读屏；
 * - loading、关闭淡出中、或 3D 屏幕投影尚未达到可见可交互状态时隐藏焦点与读屏。
 */
export function isMonitorPanelHidden(input: MonitorPanelHiddenInput): boolean {
  if (input.phase === 'fallback') return false;
  if (input.closing) return true;
  if (input.phase !== 'live') return true;
  return !input.monitorInteractive;
}

/** 前台旁项目电脑的 3D 显示器与屏幕平面共享规格（场景网格与机位/投影计算共用）。 */
export const PROJECTS_MONITOR_SPEC: MonitorScreenSpec = {
  position: [4.15, 1.02, -1.62],
  rotationY: -0.18,
  bezelLocalCenter: [0, 0.39, 0],
  bezelWidth: 0.92,
  bezelHeight: 0.58,
  bezelDepth: 0.045,
  screenLocalCenter: [0, 0.39, 0.026],
  screenWidth: 0.85,
  screenHeight: 0.52,
};

/** 正对项目电脑屏幕时的固定竖直视场角（度），避免近距透视畸变。 */
export const PROJECTS_MONITOR_FOV = 34;

/** 宽屏/平板完整框住显示器时的最大屏幕宽高占比，保留边框、支架与角落菜单空间。 */
const MONITOR_MAX_WIDTH_FRAC = 0.88;
const MONITOR_MAX_HEIGHT_FRAC = 0.8;

/** 窄屏竖屏下推近镜头保证屏幕高度可读、贴近底部边框并紧贴顶部菜单下方的占比过渡区间。 */
const MONITOR_PORTRAIT_ASPECT = 0.7;
const MONITOR_LANDSCAPE_ASPECT = 1.1;
const MONITOR_PORTRAIT_MIN_H_FRAC = 0.885;
const MONITOR_LANDSCAPE_MIN_H_FRAC = 0.7;
/** 竖屏下屏幕相对视口中心下移的视口高度占比，避开右上角菜单并收紧底部支架留白。 */
const MONITOR_PORTRAIT_Y_SHIFT_FRAC = 0.0305;

const DEG = Math.PI / 180;
const REVEAL_POS_START = 1.6;
const REVEAL_LOOK_START = 0.8;
const REVEAL_SETTLE_EDGE = 0.04;
const REVEAL_INTERACTIVE_THRESHOLD = 0.85;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function localToWorld(spec: MonitorScreenSpec, local: Vec3): Vec3 {
  const cos = Math.cos(spec.rotationY);
  const sin = Math.sin(spec.rotationY);
  return [
    spec.position[0] + local[0] * cos + local[2] * sin,
    spec.position[1] + local[1],
    spec.position[2] - local[0] * sin + local[2] * cos,
  ];
}

/** 计算显示器屏幕在世界坐标系中的中心、朝向正交基与四个角点。 */
export function computeMonitorScreenGeometry(
  spec: MonitorScreenSpec = PROJECTS_MONITOR_SPEC,
): MonitorScreenGeometry {
  const cos = Math.cos(spec.rotationY);
  const sin = Math.sin(spec.rotationY);
  const right: Vec3 = [cos, 0, -sin];
  const up: Vec3 = [0, 1, 0];
  const normal: Vec3 = [sin, 0, cos];
  const center = localToWorld(spec, spec.screenLocalCenter);
  const hw = spec.screenWidth * 0.5;
  const hh = spec.screenHeight * 0.5;

  const corner = (sx: number, sy: number): Vec3 => [
    center[0] + right[0] * (sx * hw) + up[0] * (sy * hh),
    center[1] + right[1] * (sx * hw) + up[1] * (sy * hh),
    center[2] + right[2] * (sx * hw) + up[2] * (sy * hh),
  ];

  return {
    center,
    right,
    up,
    normal,
    corners: [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)],
  };
}

/**
 * 计算正对项目电脑屏幕的机位：
 * - 光轴严格沿屏幕法线正对屏幕平面，保证投影为无梯形畸变的正矩形；
 * - 宽屏（1440×900）与平板横屏（1024×768）完整展示四面边框、支架与周边办公室；
 * - 窄屏竖屏（390×844）进一步推近并微调垂直取景，避开顶部菜单并收紧底部边框/支架留白，最大化 Finder 可用高度。
 */
export function computeProjectsCameraPose(
  aspect: number,
  spec: MonitorScreenSpec = PROJECTS_MONITOR_SPEC,
): FramedPose {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const geom = computeMonitorScreenGeometry(spec);
  const tanV = Math.tan(PROJECTS_MONITOR_FOV * 0.5 * DEG);
  const hw = spec.screenWidth * 0.5;
  const hh = spec.screenHeight * 0.5;

  const dFitW = hw / (MONITOR_MAX_WIDTH_FRAC * tanV * safeAspect);
  const dFitH = hh / (MONITOR_MAX_HEIGHT_FRAC * tanV);
  const dFull = Math.max(dFitW, dFitH);

  const portraitBlend = clamp01(
    (MONITOR_LANDSCAPE_ASPECT - safeAspect) /
      (MONITOR_LANDSCAPE_ASPECT - MONITOR_PORTRAIT_ASPECT),
  );
  const minHFrac =
    MONITOR_LANDSCAPE_MIN_H_FRAC +
    (MONITOR_PORTRAIT_MIN_H_FRAC - MONITOR_LANDSCAPE_MIN_H_FRAC) *
      portraitBlend;
  const dMax = hh / (minHFrac * tanV);
  const distance = Math.min(dFull, dMax);
  const yOffset =
    portraitBlend * MONITOR_PORTRAIT_Y_SHIFT_FRAC * (2 * distance * tanV);
  const lookAt: Vec3 = [
    geom.center[0],
    geom.center[1] + yOffset,
    geom.center[2],
  ];

  return {
    position: [
      lookAt[0] + geom.normal[0] * distance,
      lookAt[1] + geom.normal[1] * distance,
      lookAt[2] + geom.normal[2] * distance,
    ],
    lookAt,
    fov: PROJECTS_MONITOR_FOV,
  };
}

const EMPTY_RECT: MonitorOverlayRect = {
  visible: false,
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  rawWidth: 0,
  rawHeight: 0,
  croppedX: false,
  croppedY: false,
};

type RawScreenBounds = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};

function isValidProjectedCorner(c: ProjectedMonitorCorner): boolean {
  return (
    Number.isFinite(c.ndcX) &&
    Number.isFinite(c.ndcY) &&
    Number.isFinite(c.ndcZ) &&
    c.ndcZ <= 1 &&
    c.inFront !== false
  );
}

function measureProjectedBounds(
  corners: readonly ProjectedMonitorCorner[],
  viewportWidth: number,
  viewportHeight: number,
): RawScreenBounds | null {
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const c of corners) {
    if (!isValidProjectedCorner(c)) return null;
    const px = (c.ndcX * 0.5 + 0.5) * viewportWidth;
    const py = (-c.ndcY * 0.5 + 0.5) * viewportHeight;
    left = Math.min(left, px);
    right = Math.max(right, px);
    top = Math.min(top, py);
    bottom = Math.max(bottom, py);
  }
  return { left, right, top, bottom };
}

/** 将屏幕四角 NDC 投影结果转换为视口整数 CSS 像素矩形，并在竖屏宽溢出时夹取到视口边界内。 */
export function computeMonitorOverlayRect(
  corners: readonly ProjectedMonitorCorner[],
  viewportWidth: number,
  viewportHeight: number,
): MonitorOverlayRect {
  const validViewport =
    Number.isFinite(viewportWidth) &&
    Number.isFinite(viewportHeight) &&
    viewportWidth > 0 &&
    viewportHeight > 0;
  if (!validViewport || corners.length !== 4) return EMPTY_RECT;

  const raw = measureProjectedBounds(corners, viewportWidth, viewportHeight);
  if (!raw) return EMPTY_RECT;

  const rawWidth = raw.right - raw.left;
  const rawHeight = raw.bottom - raw.top;
  if (rawWidth < 2 || rawHeight < 2) return EMPTY_RECT;

  const left = Math.max(0, Math.floor(raw.left));
  const right = Math.min(viewportWidth, Math.ceil(raw.right));
  const top = Math.max(0, Math.floor(raw.top));
  const bottom = Math.min(viewportHeight, Math.ceil(raw.bottom));
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);
  if (width < 2 || height < 2) return EMPTY_RECT;

  return {
    visible: true,
    left,
    top,
    width,
    height,
    rawWidth,
    rawHeight,
    croppedX: raw.left < 0 || raw.right > viewportWidth,
    croppedY: raw.top < 0 || raw.bottom > viewportHeight,
  };
}

/** 纯函数投影：依据给定相机机位直接算出屏幕在视口里的目标矩形（供稳态基准与单测使用）。 */
export function projectMonitorScreenRect(
  pose: FramedPose,
  viewportWidth: number,
  viewportHeight: number,
  spec: MonitorScreenSpec = PROJECTS_MONITOR_SPEC,
): MonitorOverlayRect {
  if (viewportWidth <= 0 || viewportHeight <= 0) return EMPTY_RECT;
  const aspect = viewportWidth / viewportHeight;
  const geom = computeMonitorScreenGeometry(spec);
  const projected: ProjectedMonitorCorner[] = geom.corners.map((corner) => {
    const p = projectToFrame(pose, aspect, corner);
    return {
      ndcX: p.x,
      ndcY: p.y,
      ndcZ: p.depth > 0.05 ? 0 : 2,
      inFront: p.depth > 0.05,
    };
  });
  return computeMonitorOverlayRect(projected, viewportWidth, viewportHeight);
}

/** 依据当前相机与目标推近机位的距离计算 Finder 淡入进度（0 到 1，instant 模式直接返回 1）。 */
export function computeMonitorRevealProgress(
  current: FramedPose,
  target: FramedPose,
  instant: boolean,
): number {
  if (instant) return 1;
  const posDist = Math.hypot(
    current.position[0] - target.position[0],
    current.position[1] - target.position[1],
    current.position[2] - target.position[2],
  );
  const lookDist = Math.hypot(
    current.lookAt[0] - target.lookAt[0],
    current.lookAt[1] - target.lookAt[1],
    current.lookAt[2] - target.lookAt[2],
  );
  const err = Math.max(
    posDist / REVEAL_POS_START,
    lookDist / REVEAL_LOOK_START,
  );
  if (err >= 1) return 0;
  const t = clamp01(1 - (err - REVEAL_SETTLE_EDGE) / (1 - REVEAL_SETTLE_EDGE));
  return t * t * (3 - 2 * t);
}

/**
 * 计算 Finder 外层容器的定位与过渡样式：
 * - 始终使用稳态目标宽高（targetRect.width × targetRect.height），避免推近过程每帧重排 DOM；
 * - 镜头过渡中采用等比 scale + translate3d 紧贴接近中的屏幕矩形并淡入；
 * - 镜头落定后撤掉 transform（transform: none），保证文字 1:1 像素清晰、触摸滚动与点击零偏差。
 */
export function computeMonitorOverlayStyle(params: {
  readonly currentRect: MonitorOverlayRect;
  readonly targetRect: MonitorOverlayRect;
  readonly revealProgress: number;
  readonly settled: boolean;
}): MonitorOverlayStyle {
  const { currentRect, targetRect, settled } = params;
  const opacity = settled ? 1 : clamp01(params.revealProgress);
  if (!targetRect.visible || !currentRect.visible || opacity <= 0.005) {
    return {
      visible: false,
      left: targetRect.left,
      top: targetRect.top,
      width: targetRect.width,
      height: targetRect.height,
      opacity: 0,
      interactive: false,
      croppedX: targetRect.croppedX,
      transform: 'none',
    };
  }

  if (settled) {
    return {
      visible: true,
      left: targetRect.left,
      top: targetRect.top,
      width: targetRect.width,
      height: targetRect.height,
      opacity: 1,
      interactive: true,
      croppedX: targetRect.croppedX,
      transform: 'none',
    };
  }

  const targetCx = targetRect.left + targetRect.width * 0.5;
  const targetCy = targetRect.top + targetRect.height * 0.5;
  const currentCx = currentRect.left + currentRect.width * 0.5;
  const currentCy = currentRect.top + currentRect.height * 0.5;
  const dx = currentCx - targetCx;
  const dy = currentCy - targetCy;
  const scale = Math.max(
    0.2,
    Math.min(
      1.2,
      Math.min(
        currentRect.width / targetRect.width,
        currentRect.height / targetRect.height,
      ),
    ),
  );

  return {
    visible: true,
    left: targetRect.left,
    top: targetRect.top,
    width: targetRect.width,
    height: targetRect.height,
    opacity,
    interactive: opacity >= REVEAL_INTERACTIVE_THRESHOLD,
    croppedX: targetRect.croppedX,
    transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
  };
}
