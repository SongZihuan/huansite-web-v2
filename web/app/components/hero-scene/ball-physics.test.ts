import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  type BallBody,
  createToyBalls,
  DEMAND_MAX_SETTLE_MS,
  decideDemandStep,
  hasActiveBallMotion,
  settleBallsToDesk,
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
  test('初始化后的彩球已经落在桌面且处于静止状态', () => {
    const balls = createToyBalls(12);
    assert.equal(hasActiveBallMotion(balls), false);
  });

  test('未交互时 demand 模式立即停止续帧', () => {
    const balls = [makeBall({ y: 0.8, vy: 1.2 })];
    assert.equal(decideDemandStep(balls, false, 100), 'stop');
  });

  test('交互后彩球仍在空中或移动时继续续帧，落稳后停止', () => {
    const airborne = [makeBall({ y: 0.65, vy: 0.5 })];
    assert.equal(decideDemandStep(airborne, true, 300), 'continue');

    const resting = [makeBall({ y: 0.25, vy: 0 })];
    assert.equal(decideDemandStep(resting, true, 300), 'stop');
  });

  test('超过硬上限时间后返回 settle，并将速度归零且放回桌面', () => {
    const balls = [makeBall({ y: 0.9, vx: 0.8, vy: 1.5, vz: -0.4 })];
    assert.equal(decideDemandStep(balls, true, DEMAND_MAX_SETTLE_MS), 'settle');
    settleBallsToDesk(balls);
    assert.equal(balls[0]?.y, balls[0]?.radius);
    assert.equal(hasActiveBallMotion(balls), false);
  });
});
