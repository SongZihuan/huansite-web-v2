import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  blendPose,
  type FramedPose,
  type FrameInsets,
  type FrameTarget,
  fitPoseToTargets,
  projectToFrame,
  targetsFit,
} from './office-framing.ts';

const basePose: FramedPose = {
  position: [0, 2, 6],
  lookAt: [0, 2, 0],
  fov: 45,
};

const zeroInsets: FrameInsets = { top: 0, bottom: 0, side: 0 };

describe('办公室机位取景投影与自适应计算', () => {
  test('注视点正中的世界坐标投影到画面中心 (0, 0)', () => {
    const p = projectToFrame(basePose, 1.5, [0, 2, 0]);
    assert.equal(
      Math.abs(p.x) < 1e-9 &&
        Math.abs(p.y) < 1e-9 &&
        Math.abs(p.depth - 6) < 1e-9,
      true,
    );
  });

  test('目标已完整落在画面内时 fitPoseToTargets 原样返回原机位', () => {
    const targets: FrameTarget[] = [{ center: [0, 2, 0], radius: 0.5 }];
    const fitted = fitPoseToTargets(basePose, 1.6, targets, zeroInsets, {
      maxFov: 80,
      maxDolly: 1.5,
    });
    assert.strictEqual(fitted, basePose);
  });

  test('竖屏窄画面装不下横向目标时先放宽 fov 使目标落入可用区域', () => {
    const targets: FrameTarget[] = [
      { center: [-1.4, 2, 0], radius: 0.2 },
      { center: [1.4, 2, 0], radius: 0.2 },
    ];
    const fitted = fitPoseToTargets(basePose, 0.5, targets, zeroInsets, {
      maxFov: 80,
      maxDolly: 1.5,
    });
    assert.equal(
      fitted.fov > basePose.fov &&
        fitted.fov <= 80 &&
        targetsFit(fitted, 0.5, targets, zeroInsets),
      true,
    );
  });

  test('fov 达到上限仍装不下目标时沿视线拉远机位且不漂移注视点', () => {
    const targets: FrameTarget[] = [
      { center: [-3.2, 2, 0], radius: 0.2 },
      { center: [3.2, 2, 0], radius: 0.2 },
    ];
    const fitted = fitPoseToTargets(basePose, 0.5, targets, zeroInsets, {
      maxFov: 60,
      maxDolly: 2.5,
    });
    assert.equal(
      fitted.fov === 60 &&
        fitted.position[2] > basePose.position[2] &&
        fitted.lookAt[0] === basePose.lookAt[0] &&
        targetsFit(fitted, 0.5, targets, zeroInsets),
      true,
    );
  });

  test('blendPose 在纵横比大于等于 wideAt 时返回宽屏机位、小于等于 tallAt 时返回竖屏机位', () => {
    const tall: FramedPose = {
      position: [4, 4, 2],
      lookAt: [1, 1, -1],
      fov: 68,
    };
    assert.strictEqual(blendPose(basePose, tall, 1.4, 0.6, 1.2), basePose);
    assert.strictEqual(blendPose(basePose, tall, 0.5, 0.6, 1.2), tall);
  });

  test('blendPose 在中间纵横比按线性比例插值位置与 fov', () => {
    const tall: FramedPose = {
      position: [4, 4, 2],
      lookAt: [2, 0, -2],
      fov: 65,
    };
    const mid = blendPose(basePose, tall, 1, 0.5, 1.5);
    assert.deepEqual(mid, {
      position: [2, 3, 4],
      lookAt: [1, 1, -1],
      fov: 55,
    });
  });
});
