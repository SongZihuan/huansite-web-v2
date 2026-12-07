import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  clamp01,
  heroCollapseProgress,
  isLowEndDevice,
} from './scene-runtime.ts';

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

describe('低档设备判断', () => {
  const desktop = {
    cores: 8,
    memoryGb: 8,
    coarsePointer: false,
    shortSide: 900,
  };

  test('8 核 8 GB 的桌面不是低档设备', () => {
    assert.equal(isLowEndDevice(desktop), false);
  });

  test('2 核设备是低档设备', () => {
    assert.equal(isLowEndDevice({ ...desktop, cores: 2 }), true);
  });

  test('内存 4 GB 的设备是低档设备', () => {
    assert.equal(isLowEndDevice({ ...desktop, memoryGb: 4 }), true);
  });

  test('短边 390 的触屏是低档设备', () => {
    assert.equal(
      isLowEndDevice({ ...desktop, coarsePointer: true, shortSide: 390 }),
      true,
    );
  });

  test('读不到核数和内存的大屏桌面不是低档设备', () => {
    assert.equal(
      isLowEndDevice({ coarsePointer: false, shortSide: 900 }),
      false,
    );
  });
});
