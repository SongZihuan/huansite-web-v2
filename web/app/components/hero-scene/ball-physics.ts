/**
 * 依赖输入：彩球数量、桌面边界与鼠标指针在桌面平面上的世界坐标。
 * 目标输出：无 WASM 的轻量 3D 弹跳与鼠标排斥物理状态更新、落稳判定与兜底接地函数。
 * 任务边界：纯数值仿真，不创建 Three.js 网格或触发 React 状态更新。
 */

export type BallBody = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  color: string;
};

export type DemandStepDecision = 'continue' | 'settle' | 'stop';

export type DemandClock = {
  settleElapsedMs: number;
  pointerElapsedMs: number;
};

export const DEMAND_MAX_SETTLE_MS = 2000;
export const DEMAND_POINTER_ACTIVE_MS = 240;
export const MAX_CLOCK_STEP_S = 0.1;

export function createDemandClock(): DemandClock {
  return { settleElapsedMs: 0, pointerElapsedMs: DEMAND_POINTER_ACTIVE_MS };
}

export function resetDemandSettleClock(clock: DemandClock): void {
  clock.settleElapsedMs = 0;
}

export function resetDemandPointerClock(clock: DemandClock): void {
  clock.settleElapsedMs = 0;
  clock.pointerElapsedMs = 0;
}

export function advanceDemandClock(
  clock: DemandClock,
  deltaSeconds: number,
): void {
  const clamped = Math.min(Math.max(deltaSeconds, 0), MAX_CLOCK_STEP_S);
  const stepMs = clamped * 1000;
  clock.settleElapsedMs += stepMs;
  clock.pointerElapsedMs += stepMs;
}

const PALETTE = [
  '#ef4444',
  '#facc15',
  '#2563eb',
  '#22c55e',
  '#fb923c',
  '#ec4899',
  '#38bdf8',
] as const;

const BOUNDS = { minX: -4.2, maxX: 4.2, minZ: -1.3, maxZ: 2.35 };
const GRAVITY = -14.5;
const DAMPING = 0.985;
const BOUNCE = 0.56;

function seeded(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createToyBalls(count: number): BallBody[] {
  const balls: BallBody[] = [];
  for (let i = 0; i < count; i++) {
    const radius = 0.17 + seeded(i, 1) * 0.13;
    const spread = seeded(i, 2);
    const x = -3.6 + spread * 7.2;
    const z = -0.85 + seeded(i, 3) * 2.5;
    const y = radius + 0.04 + seeded(i, 4) * 0.25;
    balls.push({
      x,
      y,
      z,
      vx: (seeded(i, 5) - 0.5) * 0.45,
      vy: 0,
      vz: (seeded(i, 6) - 0.5) * 0.35,
      radius,
      color: PALETTE[i % PALETTE.length] ?? '#facc15',
    });
  }
  const idlePointer = { x: 0, z: 0, active: false };
  for (let s = 0; s < 36; s++) {
    stepToyBalls(balls, 0.025, idlePointer, 0, false);
  }
  settleBallsToDesk(balls);
  return balls;
}

export function stepToyBalls(
  balls: BallBody[],
  dt: number,
  pointer: { x: number; z: number; active: boolean },
  elapsed: number,
  allowAmbientHop = true,
): void {
  const step = Math.min(dt, 0.035);
  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];
    if (!ball) continue;
    integrateBall(ball, step, pointer, elapsed, i, allowAmbientHop);
  }
  resolvePairCollisions(balls);
}

export function hasActiveBallMotion(balls: readonly BallBody[]): boolean {
  for (const ball of balls) {
    const speedSq = ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz;
    if (speedSq > 0.0025 || ball.y > ball.radius) return true;
  }
  return false;
}

export function settleBallsToDesk(balls: BallBody[]): void {
  for (const ball of balls) {
    ball.y = ball.radius;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    clampBallHorizontal(ball);
  }
}

export function decideDemandStep(
  balls: readonly BallBody[],
  settleElapsedMs: number,
  maxSettleMs = DEMAND_MAX_SETTLE_MS,
): DemandStepDecision {
  if (!hasActiveBallMotion(balls)) return 'stop';
  if (settleElapsedMs >= maxSettleMs) return 'settle';
  return 'continue';
}

function integrateBall(
  ball: BallBody,
  dt: number,
  pointer: { x: number; z: number; active: boolean },
  elapsed: number,
  index: number,
  allowAmbientHop: boolean,
): void {
  ball.vy += GRAVITY * dt;
  applyPointerPush(ball, pointer, dt);
  if (allowAmbientHop) applyGentleHop(ball, elapsed, index);

  ball.vx *= DAMPING;
  ball.vz *= DAMPING;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  clampBallToDesk(ball);
}

function applyPointerPush(
  ball: BallBody,
  pointer: { x: number; z: number; active: boolean },
  dt: number,
): void {
  if (!pointer.active) return;
  const dx = ball.x - pointer.x;
  const dz = ball.z - pointer.z;
  const distSq = dx * dx + dz * dz;
  const reach = 1.65 + ball.radius;
  if (distSq >= reach * reach || distSq < 0.0001) return;

  const dist = Math.sqrt(distSq);
  const strength = ((reach - dist) / reach) * 18 * dt;
  ball.vx += (dx / dist) * strength;
  ball.vz += (dz / dist) * strength;
  ball.vy = Math.max(ball.vy, 2.2 * ((reach - dist) / reach));
}

function applyGentleHop(ball: BallBody, elapsed: number, index: number): void {
  const resting = ball.y <= ball.radius + 0.02 && Math.abs(ball.vy) < 0.15;
  if (!resting) return;
  const phase = (elapsed * 0.7 + index * 1.37) % 5.5;
  if (phase < 0.03) {
    ball.vy = 2.4 + (index % 3) * 0.55;
  }
}

function clampBallHorizontal(ball: BallBody): void {
  if (ball.x < BOUNDS.minX + ball.radius) {
    ball.x = BOUNDS.minX + ball.radius;
    ball.vx = Math.abs(ball.vx) * BOUNCE;
  } else if (ball.x > BOUNDS.maxX - ball.radius) {
    ball.x = BOUNDS.maxX - ball.radius;
    ball.vx = -Math.abs(ball.vx) * BOUNCE;
  }
  if (ball.z < BOUNDS.minZ + ball.radius) {
    ball.z = BOUNDS.minZ + ball.radius;
    ball.vz = Math.abs(ball.vz) * BOUNCE;
  } else if (ball.z > BOUNDS.maxZ - ball.radius) {
    ball.z = BOUNDS.maxZ - ball.radius;
    ball.vz = -Math.abs(ball.vz) * BOUNCE;
  }
}

function clampBallToDesk(ball: BallBody): void {
  if (ball.y < ball.radius) {
    ball.y = ball.radius;
    ball.vy = Math.abs(ball.vy) > 0.35 ? -ball.vy * BOUNCE : 0;
  }
  clampBallHorizontal(ball);
}

function resolvePairCollisions(balls: BallBody[]): void {
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (!b) continue;
      separatePair(a, b);
    }
  }
}

function separatePair(a: BallBody, b: BallBody): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq >= minDist * minDist || distSq < 0.00001) return;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const nz = dz / dist;
  const overlap = (minDist - dist) * 0.5;

  a.x -= nx * overlap;
  a.y -= ny * overlap;
  a.z -= nz * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  b.z += nz * overlap;

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const rvz = b.vz - a.vz;
  const rel = rvx * nx + rvy * ny + rvz * nz;
  if (rel >= 0) return;

  const impulse = -rel * 0.72;
  a.vx -= nx * impulse;
  a.vy -= ny * impulse;
  a.vz -= nz * impulse;
  b.vx += nx * impulse;
  b.vy += ny * impulse;
  b.vz += nz * impulse;
}
