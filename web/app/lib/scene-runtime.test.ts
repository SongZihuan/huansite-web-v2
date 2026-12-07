import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { isLowEndDevice } from './scene-runtime.ts';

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
