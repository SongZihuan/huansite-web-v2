import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  DEFAULT_CUTAWAY_HYSTERESIS,
  OFFICE_WALL_PLANES,
  shouldHideWall,
  stepWallVisibility,
  WALL_FADE_DURATION_S,
  wallSignedDistance,
} from './cutaway-walls.ts';

describe('剖面模型墙体朝向相机自动隐藏与滞回判定', () => {
  test('默认斜俯机位位于两面墙室内一侧时有向距离为负且均保持显示', () => {
    const cam: readonly [number, number, number] = [11.4, 8.8, 11.8];
    assert.equal(
      wallSignedDistance(cam, OFFICE_WALL_PLANES.window) < 0 &&
        wallSignedDistance(cam, OFFICE_WALL_PLANES.left) < 0 &&
        !shouldHideWall(cam, OFFICE_WALL_PLANES.window, false) &&
        !shouldHideWall(cam, OFFICE_WALL_PLANES.left, false),
      true,
    );
  });

  test('相机绕到后侧落地窗墙外侧超过隐藏阈值时返回隐藏', () => {
    const cam: readonly [number, number, number] = [2.0, 8.5, -10.5];
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.window, false), true);
  });

  test('相机绕到左侧青绿墙外侧超过隐藏阈值时返回隐藏，窗墙仍保持显示', () => {
    const cam: readonly [number, number, number] = [-14.0, 8.2, 2.0];
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.left, false), true);
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.window, false), false);
  });

  test('相机绕到后左外角时两面墙同时满足外侧条件均返回隐藏', () => {
    const cam: readonly [number, number, number] = [-13.5, 8.8, -11.0];
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.left, false), true);
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.window, false), true);
  });

  test('滞回区间内当前可见的墙体不会提前隐藏', () => {
    // 窗墙 z=-5.5，外法线 (0,0,-1)，z=-5.60 对应外侧 0.10m，小于 hideThreshold(0.20)
    const cam: readonly [number, number, number] = [0, 6.0, -5.6];
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.window, false), false);
  });

  test('滞回区间内当前已隐藏的墙体不会立即闪回显示', () => {
    // z=-5.35 对应内侧 0.15m（signedDist = -0.15），仍在 showThreshold(-0.25) 与 hideThreshold(0.20) 之间
    const cam: readonly [number, number, number] = [0, 6.0, -5.35];
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.window, true), true);
  });

  test('相机越过恢复阈值回到室内一侧后隐藏墙体恢复显示', () => {
    const insideZ =
      OFFICE_WALL_PLANES.window.point[2] -
      DEFAULT_CUTAWAY_HYSTERESIS.showThreshold +
      0.1;
    const cam: readonly [number, number, number] = [0, 6.0, insideZ];
    assert.equal(shouldHideWall(cam, OFFICE_WALL_PLANES.window, true), false);
  });

  test('可见度步进在 250ms 内平滑淡出到 0 并在恢复时淡入回 1', () => {
    const halfOut = stepWallVisibility(
      1,
      true,
      WALL_FADE_DURATION_S * 0.5,
      false,
    );
    const fullOut = stepWallVisibility(
      halfOut,
      true,
      WALL_FADE_DURATION_S * 0.5,
      false,
    );
    const fullIn = stepWallVisibility(
      fullOut,
      false,
      WALL_FADE_DURATION_S,
      false,
    );
    assert.equal(halfOut === 0.5 && fullOut === 0 && fullIn === 1, true);
  });

  test('减少动态效果模式（instant=true）单帧直接切换不播放过渡', () => {
    assert.equal(stepWallVisibility(1, true, 0.016, true), 0);
    assert.equal(stepWallVisibility(0, false, 0.016, true), 1);
  });
});
