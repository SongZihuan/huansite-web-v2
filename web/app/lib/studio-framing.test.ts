import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { projectToFrame } from './office-framing.ts';
import {
  advancePhaseClock,
  computeStudioFraming,
  createPhaseClock,
  STUDIO_MONITORS_LEFT,
  STUDIO_MONITORS_RIGHT,
  STUDIO_MONITORS_Z,
} from './studio-framing.ts';

describe('开场与钻屏计时', () => {
  test('每帧 0.2 秒的慢帧下 4 秒开场在第 21 帧走完', () => {
    const clock = createPhaseClock();
    let progress = 0;
    let frames = 0;
    for (let now = 0; progress < 1; now += 0.2) {
      progress = advancePhaseClock(clock, now, 4);
      frames += 1;
    }
    assert.equal(frames, 21);
  });

  test('停顿 10 秒只计 0.25 秒，开场进度为 0.0625', () => {
    const clock = createPhaseClock();
    advancePhaseClock(clock, 0, 4);
    assert.equal(advancePhaseClock(clock, 10, 4), 0.0625);
  });
});

describe('工作室机位窄屏自适应构图', () => {
  test('宽屏 1440×900 维持默认中景机位与 40 度视场角不变', () => {
    const desktop = computeStudioFraming(1440, 900);
    assert.deepEqual(desktop.studioPos, [0, 0.82, 1.96]);
    assert.deepEqual(desktop.studioLook, [0, 0.44, -0.28]);
    assert.equal(desktop.studioFov, 40);
  });

  test('宽屏 1024×768 维持默认高度、注视点与 40 度视场角不变', () => {
    const tablet = computeStudioFraming(1024, 768);
    assert.equal(tablet.studioPos[0], 0);
    assert.equal(tablet.studioPos[1], 0.82);
    assert.deepEqual(tablet.studioLook, [0, 0.44, -0.28]);
    assert.equal(tablet.studioFov, 40);
  });

  test('手机竖屏 390×844、390×788 与 360×724 完整容纳副屏、主屏底部提示与委托信', () => {
    for (const [w, h] of [
      [390, 844],
      [390, 788],
      [360, 724],
    ] as const) {
      const f = computeStudioFraming(w, h);
      const aspect = w / h;
      const pose = {
        position: f.studioPos,
        lookAt: f.studioLook,
        fov: f.studioFov,
      };
      const sideLeft = projectToFrame(pose, aspect, [
        STUDIO_MONITORS_LEFT,
        0.49,
        STUDIO_MONITORS_Z,
      ]);
      const mainRight = projectToFrame(pose, aspect, [
        STUDIO_MONITORS_RIGHT,
        0.56,
        -0.36,
      ]);
      const mainPrompt = projectToFrame(pose, aspect, [0, 0.22, -0.33]);
      const letterRight = projectToFrame(pose, aspect, [0.62, 0.02, 0.4]);
      const letterFront = projectToFrame(pose, aspect, [0.47, 0.02, 0.52]);

      assert.ok(sideLeft.x >= -0.98, `${w}x${h} sideLeft.x=${sideLeft.x}`);
      assert.ok(mainRight.x <= 0.98, `${w}x${h} mainRight.x=${mainRight.x}`);
      assert.ok(
        Math.abs(mainPrompt.x) <= 0.9 &&
          mainPrompt.y >= -0.5 &&
          mainPrompt.y <= 0.5,
        `${w}x${h} mainPrompt=(${mainPrompt.x}, ${mainPrompt.y})`,
      );
      assert.ok(
        letterRight.x <= 0.98 && letterFront.y >= -0.75,
        `${w}x${h} letter=(${letterRight.x}, ${letterFront.y})`,
      );
      assert.ok(
        f.studioPos[2] <= 3.1,
        `${w}x${h} studioZ=${f.studioPos[2]} should stay close for readability`,
      );
      assert.ok(f.fogNear > 3.5);
    }
  });

  test('手机竖屏 390×844 桌面前沿落入画面下部以消除底部大片黑空', () => {
    const f = computeStudioFraming(390, 844);
    const deskFront = projectToFrame(
      { position: f.studioPos, lookAt: f.studioLook, fov: f.studioFov },
      390 / 844,
      [0, -0.08, 0.96],
    );
    assert.ok(
      deskFront.y <= -0.72,
      `deskFront.y=${deskFront.y} leaves too much empty black space at bottom`,
    );
  });

  test('从竖屏到宽屏的各种纵横比，3D 投影下视野左缘都不裁掉副屏', () => {
    const clipped = [
      0.46, 0.6, 0.75, 0.9, 1, 1.15, 1.25, 1.33, 1.45, 1.6, 2,
    ].filter((aspect) => {
      const f = computeStudioFraming(aspect * 900, 900);
      const left = projectToFrame(
        { position: f.studioPos, lookAt: f.studioLook, fov: f.studioFov },
        aspect,
        [STUDIO_MONITORS_LEFT, 0.49, STUDIO_MONITORS_Z],
      );
      return left.x < -1.01;
    });
    assert.deepEqual(clipped, []);
  });

  test('从竖屏到宽屏的各种纵横比，3D 投影下视野右缘都不裁掉主屏', () => {
    const clipped = [
      0.46, 0.6, 0.75, 0.9, 1, 1.15, 1.25, 1.33, 1.45, 1.6, 2,
    ].filter((aspect) => {
      const f = computeStudioFraming(aspect * 900, 900);
      const right = projectToFrame(
        { position: f.studioPos, lookAt: f.studioLook, fov: f.studioFov },
        aspect,
        [STUDIO_MONITORS_RIGHT, 0.56, -0.36],
      );
      return right.x > 1.01;
    });
    assert.deepEqual(clipped, []);
  });
});
