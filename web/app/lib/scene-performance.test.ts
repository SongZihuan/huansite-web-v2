import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CAVEAT_SETTLE_FRAMES,
  evaluatePerformanceTier,
  initialPerformanceTier,
  tierDpr,
  tierUseSoftShadows,
  WINDOW_SIZE,
} from './scene-performance.ts';

describe('3D 自适应性能降级', () => {
  test('存在软件渲染性能告警时初始降为 reduced，否则为 full', () => {
    assert.equal(initialPerformanceTier(true), 'reduced');
    assert.equal(initialPerformanceTier(false), 'full');
  });

  test('软件渲染在渲染完稳定帧后切到 demand 释放主线程', () => {
    assert.equal(
      evaluatePerformanceTier('reduced', {
        avgFrameMs: 25,
        sampleCount: 4,
        settledFrames: CAVEAT_SETTLE_FRAMES - 1,
        majorCaveat: true,
      }),
      'reduced',
    );
    assert.equal(
      evaluatePerformanceTier('reduced', {
        avgFrameMs: 25,
        sampleCount: 6,
        settledFrames: CAVEAT_SETTLE_FRAMES,
        majorCaveat: true,
      }),
      'demand',
    );
  });

  test('硬件环境下持续掉帧按 full -> reduced -> demand 逐级降级', () => {
    assert.equal(
      evaluatePerformanceTier('full', {
        avgFrameMs: 20,
        sampleCount: WINDOW_SIZE,
        settledFrames: WINDOW_SIZE,
        majorCaveat: false,
      }),
      'full',
    );
    assert.equal(
      evaluatePerformanceTier('full', {
        avgFrameMs: 48,
        sampleCount: WINDOW_SIZE,
        settledFrames: WINDOW_SIZE,
        majorCaveat: false,
      }),
      'reduced',
    );
    assert.equal(
      evaluatePerformanceTier('reduced', {
        avgFrameMs: 48,
        sampleCount: WINDOW_SIZE,
        settledFrames: WINDOW_SIZE * 2,
        majorCaveat: false,
      }),
      'demand',
    );
  });

  test('降级后限制 dpr 为 1 并关闭昂贵软阴影', () => {
    assert.deepEqual(tierDpr('full'), [1, 2]);
    assert.equal(tierDpr('reduced'), 1);
    assert.equal(tierDpr('demand'), 1);
    assert.equal(tierUseSoftShadows('full'), true);
    assert.equal(tierUseSoftShadows('reduced'), false);
    assert.equal(tierUseSoftShadows('demand'), false);
  });
});
