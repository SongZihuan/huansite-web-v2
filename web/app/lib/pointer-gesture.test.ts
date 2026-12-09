import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CLICK_LONG_PRESS_MS,
  CLICK_MAX_DISTANCE_PX,
  isClickGesture,
  isDragGesture,
  pointerMoveDistance,
} from './pointer-gesture.ts';

describe('指针点击与拖动判定', () => {
  test('原地短按被判定为点击而非拖动', () => {
    const sample = {
      startX: 200,
      startY: 300,
      endX: 202,
      endY: 301,
      startTimeMs: 1000,
      endTimeMs: 1120,
    };
    assert.equal(isClickGesture(sample), true);
  });

  test('位移等于 6px 且短于 300ms 仍判定为点击', () => {
    const sample = {
      startX: 100,
      startY: 100,
      endX: 100 + CLICK_MAX_DISTANCE_PX,
      endY: 100,
      startTimeMs: 1000,
      endTimeMs: 1150,
    };
    assert.equal(isDragGesture(sample), false);
  });

  test('位移超过 6px 判定为拖动（不触发点击）', () => {
    const sample = {
      startX: 100,
      startY: 100,
      endX: 100 + CLICK_MAX_DISTANCE_PX + 0.5,
      endY: 100,
      startTimeMs: 1000,
      endTimeMs: 1080,
    };
    assert.equal(isDragGesture(sample), true);
  });

  test('按住达到 300ms 且有轻微位移（如慢速三指拖动）判定为拖动', () => {
    const sample = {
      startX: 400,
      startY: 200,
      endX: 402,
      endY: 201,
      startTimeMs: 1000,
      endTimeMs: 1000 + CLICK_LONG_PRESS_MS,
    };
    assert.equal(isDragGesture(sample), true);
  });

  test('按住达到 300ms 但完全无位移时仍判定为点击', () => {
    const sample = {
      startX: 400,
      startY: 200,
      endX: 400,
      endY: 200,
      startTimeMs: 1000,
      endTimeMs: 1500,
    };
    assert.equal(isClickGesture(sample), true);
  });

  test('拖出后又拖回起点附近时依据过程峰值位移判定为拖动', () => {
    const sample = {
      startX: 300,
      startY: 300,
      endX: 301,
      endY: 300,
      startTimeMs: 1000,
      endTimeMs: 1180,
      maxDistancePx: 28,
    };
    assert.equal(isDragGesture(sample), true);
  });

  test('R3F 传入的 deltaPx 超过阈值时判定为拖动', () => {
    const sample = {
      startX: 100,
      startY: 100,
      endX: 100,
      endY: 100,
      startTimeMs: 1000,
      endTimeMs: 1050,
      deltaPx: 9,
    };
    assert.equal(isDragGesture(sample), true);
  });

  test('双指触控手势判定为拖动', () => {
    const sample = {
      startX: 100,
      startY: 100,
      endX: 100,
      endY: 100,
      startTimeMs: 1000,
      endTimeMs: 1080,
      multiTouch: true,
    };
    assert.equal(isDragGesture(sample), true);
  });

  test('pointerMoveDistance 取起止直线距离、deltaPx 与峰值位移的最大值', () => {
    assert.equal(
      pointerMoveDistance({
        startX: 0,
        startY: 0,
        endX: 3,
        endY: 4,
        deltaPx: 8,
        maxDistancePx: 12,
      }),
      12,
    );
  });
});
