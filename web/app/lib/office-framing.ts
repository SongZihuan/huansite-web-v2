/**
 * 依赖输入：机位（位置、注视点、竖直视场角）、画面宽高比、需要入画的目标球（世界坐标）。
 * 目标输出：目标在画面里的归一化坐标，以及按宽高比放宽视场角、再沿视线拉远后的机位，
 * 保证目标完整落在去掉页头与底部控件之后的可见区域里。
 * 任务边界：纯数值计算，不依赖 React、DOM 或 Three.js；只放大取景，不收窄已有机位。
 */

export type Vec3 = readonly [number, number, number];

export type FramedPose = {
  readonly position: Vec3;
  readonly lookAt: Vec3;
  readonly fov: number;
};

/** 需要完整入画的目标：球心与半径（米）。 */
export type FrameTarget = {
  readonly center: Vec3;
  readonly radius: number;
};

/**
 * 画面里可用的区域。top、bottom 是被页头、底部控件遮住的高度占整幅画面的比例，
 * side 是左右各留出的宽度比例。
 */
export type FrameInsets = {
  readonly top: number;
  readonly bottom: number;
  readonly side: number;
};

export type FitLimits = {
  /** 允许放宽到的最大竖直视场角（度）。 */
  readonly maxFov: number;
  /** 沿视线拉远的最大倍数（相对机位到注视点的距离）。 */
  readonly maxDolly: number;
};

const DEG = Math.PI / 180;

type Basis = {
  readonly forward: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
};

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(a: Vec3): Vec3 {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}

function cameraBasis(pose: FramedPose): Basis {
  const forward = normalize(sub(pose.lookAt, pose.position));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  return { forward, right, up };
}

/** 目标球心在画面里的归一化坐标：x、y 各在 -1 到 1 之间即在画面内，y 向上为正。 */
export function projectToFrame(
  pose: FramedPose,
  aspect: number,
  point: Vec3,
): { x: number; y: number; depth: number } {
  const basis = cameraBasis(pose);
  const d = sub(point, pose.position);
  const depth = dot(d, basis.forward);
  const tanV = Math.tan(pose.fov * 0.5 * DEG);
  const tanH = tanV * aspect;
  const safeDepth = Math.max(depth, 1e-6);
  return {
    x: dot(d, basis.right) / (safeDepth * tanH),
    y: dot(d, basis.up) / (safeDepth * tanV),
    depth,
  };
}

// 在给定机位下，让所有目标都落进可用区域所需的竖直半视场角正切。
function requiredTanV(
  pose: FramedPose,
  aspect: number,
  targets: readonly FrameTarget[],
  insets: FrameInsets,
): number {
  const basis = cameraBasis(pose);
  const usableX = Math.max(0.05, 1 - 2 * insets.side) * aspect;
  const usableTop = Math.max(0.05, 1 - 2 * insets.top);
  const usableBottom = Math.max(0.05, 1 - 2 * insets.bottom);
  let need = 0;
  for (const t of targets) {
    const d = sub(t.center, pose.position);
    const depth = dot(d, basis.forward);
    if (depth <= t.radius) return Number.POSITIVE_INFINITY;
    const x = dot(d, basis.right);
    const y = dot(d, basis.up);
    need = Math.max(
      need,
      (Math.abs(x) + t.radius) / (depth * usableX),
      (y + t.radius) / (depth * usableTop),
      (t.radius - y) / (depth * usableBottom),
    );
  }
  return need;
}

function dollied(pose: FramedPose, scale: number): FramedPose {
  const back = sub(pose.position, pose.lookAt);
  return {
    position: [
      pose.lookAt[0] + back[0] * scale,
      pose.lookAt[1] + back[1] * scale,
      pose.lookAt[2] + back[2] * scale,
    ],
    lookAt: pose.lookAt,
    fov: pose.fov,
  };
}

/** 目标是否都完整落在可用区域里。 */
export function targetsFit(
  pose: FramedPose,
  aspect: number,
  targets: readonly FrameTarget[],
  insets: FrameInsets,
): boolean {
  const need = requiredTanV(pose, aspect, targets, insets);
  return need <= Math.tan(pose.fov * 0.5 * DEG) + 1e-9;
}

/**
 * 让目标完整入画：已经装得下时原样返回；否则先放宽视场角（不超过 maxFov），
 * 仍装不下再沿视线拉远（不超过 maxDolly 倍）。注视点不变，所以构图中心不漂移。
 */
export function fitPoseToTargets(
  pose: FramedPose,
  aspect: number,
  targets: readonly FrameTarget[],
  insets: FrameInsets,
  limits: FitLimits,
): FramedPose {
  const tanNow = Math.tan(pose.fov * 0.5 * DEG);
  const need = requiredTanV(pose, aspect, targets, insets);
  if (need <= tanNow) return pose;
  const tanMax = Math.tan(limits.maxFov * 0.5 * DEG);
  if (need <= tanMax) {
    return { ...pose, fov: (2 * Math.atan(need)) / DEG };
  }
  const widest: FramedPose = {
    ...pose,
    fov: Math.max(pose.fov, limits.maxFov),
  };
  let lo = 1;
  let hi = Math.max(1, limits.maxDolly);
  if (requiredTanV(dollied(widest, hi), aspect, targets, insets) > tanMax) {
    return dollied(widest, hi);
  }
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    if (requiredTanV(dollied(widest, mid), aspect, targets, insets) > tanMax) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return dollied(widest, hi);
}

/** 宽屏与竖屏两组机位之间按宽高比线性过渡：aspect ≥ wideAt 用宽屏，≤ tallAt 用竖屏。 */
export function blendPose(
  wide: FramedPose,
  tall: FramedPose,
  aspect: number,
  tallAt: number,
  wideAt: number,
): FramedPose {
  const span = wideAt - tallAt;
  const t = span > 0 ? Math.max(0, Math.min(1, (wideAt - aspect) / span)) : 0;
  if (t === 0) return wide;
  if (t === 1) return tall;
  const mix = (a: Vec3, b: Vec3): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  return {
    position: mix(wide.position, tall.position),
    lookAt: mix(wide.lookAt, tall.lookAt),
    fov: wide.fov + (tall.fov - wide.fov) * t,
  };
}
