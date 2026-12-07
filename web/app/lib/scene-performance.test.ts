import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CAVEAT_SETTLE_FRAMES,
  createPerformanceTracker,
  initialCanvasTier,
  initialPerformanceTier,
  medianFrameMs,
  type PerformanceTier,
  resetPerformanceTracker,
  SOFTWARE_DPR,
  stepPerformanceTracker,
  tierDpr,
  tierUseSoftShadows,
  WARMUP_FRAMES,
  WINDOW_SIZE,
} from './scene-performance.ts';

function feedFrames(
  tracker: ReturnType<typeof createPerformanceTracker>,
  tier: PerformanceTier,
  intervals: readonly number[],
  majorCaveat = false,
): PerformanceTier {
  let current = tier;
  for (const ms of intervals) {
    current = stepPerformanceTracker(tracker, current, ms, majorCaveat);
  }
  return current;
}

describe('3D 自适应性能降级', () => {
  test('存在软件渲染性能告警时初始降为 reduced，否则为 full', () => {
    assert.equal(initialPerformanceTier(true), 'reduced');
    assert.equal(initialPerformanceTier(false), 'full');
  });

  test('中位数过滤单帧毛刺，不被偶发卡顿拉高', () => {
    const samples = [16, 17, 16, 16, 240, 17, 16, 16, 17, 16];
    assert.equal(medianFrameMs(samples), 16);
  });

  test('软件渲染在渲染完稳定帧后切到 demand 释放主线程', () => {
    const tracker = createPerformanceTracker();
    let tier: PerformanceTier = 'reduced';
    for (let i = 0; i < CAVEAT_SETTLE_FRAMES - 1; i++) {
      tier = stepPerformanceTracker(tracker, tier, 25, true);
    }
    assert.equal(tier, 'reduced');
    tier = stepPerformanceTracker(tracker, tier, 25, true);
    assert.equal(tier, 'demand');
  });

  test('预热帧与单次慢窗口不会触发降档，恢复流畅后重置计数', () => {
    const tracker = createPerformanceTracker();
    // 预热期的慢帧被跳过
    let tier = feedFrames(
      tracker,
      'full',
      Array.from({ length: WARMUP_FRAMES }, () => 180),
    );
    assert.equal(tier, 'full');

    // 单个慢窗口不降档
    tier = feedFrames(
      tracker,
      tier,
      Array.from({ length: WINDOW_SIZE }, () => 55),
    );
    assert.equal(tier, 'full');

    // 紧接着一个流畅窗口重置慢窗口计数
    tier = feedFrames(
      tracker,
      tier,
      Array.from({ length: WINDOW_SIZE }, () => 16),
    );
    assert.equal(tier, 'full');
    assert.equal(tracker.slowStreak, 0);
  });

  test('连续两个慢窗口才按 full -> reduced -> demand 逐级降档', () => {
    const tracker = createPerformanceTracker();
    let tier = feedFrames(
      tracker,
      'full',
      Array.from({ length: WARMUP_FRAMES }, () => 16),
    );
    // 连续两个慢窗口 -> reduced
    tier = feedFrames(
      tracker,
      tier,
      Array.from({ length: WINDOW_SIZE * 2 }, () => 55),
    );
    assert.equal(tier, 'reduced');

    // 降档后有 2 帧预热，再连续两个慢窗口 -> demand
    tier = feedFrames(
      tracker,
      tier,
      Array.from({ length: 2 + WINDOW_SIZE * 2 }, () => 55),
    );
    assert.equal(tier, 'demand');
  });

  test('暂停或切后台恢复时清空窗口与时间戳并重新预热', () => {
    const tracker = createPerformanceTracker();
    tracker.lastTs = 12345;
    tracker.warmupRemaining = 0;
    tracker.slowStreak = 1;
    tracker.window.push(55, 60);

    resetPerformanceTracker(tracker);
    assert.equal(tracker.lastTs, 0);
    assert.equal(tracker.warmupRemaining, WARMUP_FRAMES);
    assert.equal(tracker.slowStreak, 0);
    assert.equal(tracker.window.length, 0);
  });

  test('降级后限制 dpr 为 1 并关闭昂贵软阴影', () => {
    assert.deepEqual(tierDpr('full'), [1, 2]);
    assert.equal(tierDpr('reduced'), 1);
    assert.equal(tierDpr('demand'), 1);
    assert.equal(tierUseSoftShadows('full'), true);
    assert.equal(tierUseSoftShadows('reduced'), false);
    assert.equal(tierUseSoftShadows('demand'), false);
  });

  test('软件渲染初始直接进入 demand 档位并使用低分辨率 SOFTWARE_DPR', () => {
    assert.equal(initialCanvasTier(true, false), 'demand');
    assert.equal(initialCanvasTier(false, true), 'reduced');
    assert.equal(initialCanvasTier(false, false), 'full');
    assert.equal(tierDpr('demand', true), SOFTWARE_DPR);
    assert.equal(tierDpr('reduced', true), SOFTWARE_DPR);
  });
});
