import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { clamp01, heroCollapseProgress } from './scene-runtime.ts';

describe('场景运行时计算', () => {
  test('clamp01 将数值限制在 0 到 1 之间', () => {
    assert.equal(clamp01(-0.5), 0);
    assert.equal(clamp01(0.42), 0.42);
    assert.equal(clamp01(2.5), 1);
    assert.equal(clamp01(Number.NaN), 0);
  });

  test('heroCollapseProgress 按滚动距离线性映射到 0 到 1', () => {
    assert.equal(heroCollapseProgress(0, 900, 72), 0);
    assert.equal(heroCollapseProgress(414, 900, 72), 0.5);
    assert.equal(heroCollapseProgress(828, 900, 72), 1);
    assert.equal(heroCollapseProgress(1200, 900, 72), 1);
  });
});
