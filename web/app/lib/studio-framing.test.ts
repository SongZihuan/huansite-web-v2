import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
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
  test('桌面 1440×844 维持默认中景机位与 40 度视场角', () => {
    const desktop = computeStudioFraming(1440, 844);
    assert.deepEqual(desktop.studioPos, [0, 0.82, 1.96]);
    assert.equal(desktop.studioFov, 40);
  });

  test('手机竖屏 390×788 与 360×724 拉远并放大视场角以完整容纳主副双屏', () => {
    for (const [w, h] of [
      [390, 788],
      [360, 724],
    ] as const) {
      const framing = computeStudioFraming(w, h);
      const aspect = w / h;
      const distToSide = framing.studioPos[2] - -0.18;
      const halfVisibleX =
        distToSide *
        Math.tan(((framing.studioFov * Math.PI) / 180) * 0.5) *
        aspect;
      const leftEdge = framing.studioPos[0] - halfVisibleX;
      const rightEdge = framing.studioPos[0] + halfVisibleX;
      assert.ok(leftEdge <= -1.24, `leftEdge=${leftEdge} clips side monitor`);
      assert.ok(rightEdge >= 0.67, `rightEdge=${rightEdge} clips main monitor`);
      assert.ok(
        framing.studioPos[2] <= 3.7,
        `studioZ=${framing.studioPos[2]} pulls too far for heatmap readability`,
      );
      assert.ok(framing.fogNear > 3.5);
    }
  });

  test('从竖屏到宽屏的各种纵横比，视野左缘都不裁掉副屏', () => {
    const clipped = [
      0.46, 0.6, 0.75, 0.9, 1, 1.15, 1.25, 1.33, 1.45, 1.6, 2,
    ].filter((aspect) => {
      const f = computeStudioFraming(aspect * 900, 900);
      const half =
        (f.studioPos[2] - STUDIO_MONITORS_Z) *
        Math.tan(((f.studioFov * Math.PI) / 180) * 0.5) *
        aspect;
      return f.studioPos[0] - half > STUDIO_MONITORS_LEFT + 1e-9;
    });
    assert.deepEqual(clipped, []);
  });

  test('从竖屏到宽屏的各种纵横比，视野右缘都不裁掉主屏', () => {
    const clipped = [
      0.46, 0.6, 0.75, 0.9, 1, 1.15, 1.25, 1.33, 1.45, 1.6, 2,
    ].filter((aspect) => {
      const f = computeStudioFraming(aspect * 900, 900);
      const half =
        (f.studioPos[2] - STUDIO_MONITORS_Z) *
        Math.tan(((f.studioFov * Math.PI) / 180) * 0.5) *
        aspect;
      return f.studioPos[0] + half < STUDIO_MONITORS_RIGHT - 1e-9;
    });
    assert.deepEqual(clipped, []);
  });
});
