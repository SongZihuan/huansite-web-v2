import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  type BallBody,
  createToyBalls,
  DEMAND_MAX_SETTLE_MS,
  decideDemandStep,
  hasActiveBallMotion,
  settleBallsToDesk,
  stepToyBalls,
} from './ball-physics.ts';

function makeBall(overrides?: Partial<BallBody>): BallBody {
  return {
    x: 0,
    y: 0.25,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 0.25,
    color: '#facc15',
    ...overrides,
  };
}

describe('彩球按需落稳逻辑', () => {
  test('初始化后的彩球已经落在桌面，进入 demand 时立即停帧', () => {
    const balls = createToyBalls(12);
    assert.equal(hasActiveBallMotion(balls), false);
    assert.equal(decideDemandStep(balls, 0), 'stop');
  });

  test('降档时球在空中会持续续帧直到自然落回桌面并停帧', () => {
    const balls = [makeBall({ y: 0.72, vy: 1.6 })];
    const idlePointer = { x: 0, z: 0, active: false };
    let elapsedMs = 0;
    let decision = decideDemandStep(balls, elapsedMs);
    assert.equal(decision, 'continue');

    while (decision === 'continue') {
      stepToyBalls(balls, 0.02, idlePointer, 0, false);
      elapsedMs += 20;
      decision = decideDemandStep(balls, elapsedMs);
    }

    assert.equal(decision, 'stop');
    assert.equal(balls[0]?.y, balls[0]?.radius);
    assert.equal(hasActiveBallMotion(balls), false);
  });

  test('超过硬上限时间后返回 settle，并将速度归零且放回桌面', () => {
    const balls = [makeBall({ y: 0.9, vx: 0.8, vy: 1.5, vz: -0.4 })];
    assert.equal(decideDemandStep(balls, DEMAND_MAX_SETTLE_MS), 'settle');
    settleBallsToDesk(balls);
    assert.equal(balls[0]?.y, balls[0]?.radius);
    assert.equal(hasActiveBallMotion(balls), false);
  });
});
