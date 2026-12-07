import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  advancePhaseClock,
  CRAFT_RADIUS,
  computeStudioFraming,
  createInitialCraftState,
  createPhaseClock,
  findNearbyLandmark,
  normalizeDriveInput,
  STUDIO_MONITORS_LEFT,
  STUDIO_MONITORS_RIGHT,
  STUDIO_MONITORS_Z,
  stepPlayerCraft,
  WORLD_LANDMARKS,
  WORLD_RADIUS,
} from './world-physics.ts';

describe('代码世界载具物理与地标触发', () => {
  test('包含项目、写作、对话三个地标并映射到对应路由', () => {
    const routes = WORLD_LANDMARKS.map((lm) => `${lm.id}:${lm.to}`);
    assert.deepEqual(routes, [
      'projects:/projects',
      'writing:/writing/anchor',
      'chat:/chat',
    ]);
  });

  test('对角输入归一化后模长不超过 1', () => {
    const normalized = normalizeDriveInput({
      moveX: 1,
      moveZ: -1,
      boost: true,
    });
    assert.ok(Math.hypot(normalized.moveX, normalized.moveZ) <= 1.0001);
    assert.equal(normalized.boost, true);
  });

  test('持续向前推进时载具被圆形世界边界拦截不会掉出世界', () => {
    const craft = createInitialCraftState();
    for (let i = 0; i < 400; i++) {
      stepPlayerCraft(craft, { moveX: 0.7, moveZ: -0.7, boost: true }, 0.033);
    }
    const radius = Math.hypot(craft.x, craft.z);
    assert.ok(radius <= WORLD_RADIUS - CRAFT_RADIUS + 0.001);
  });

  test('撞向地标柱体时被阻挡在柱体半径之外', () => {
    const target = WORLD_LANDMARKS[1];
    assert.ok(target);
    const craft = createInitialCraftState();
    craft.x = target.x;
    craft.z = target.z + target.pillarRadius + CRAFT_RADIUS + 1;
    for (let i = 0; i < 60; i++) {
      stepPlayerCraft(craft, { moveX: 0, moveZ: -1, boost: true }, 0.033);
    }
    const dist = Math.hypot(craft.x - target.x, craft.z - target.z);
    assert.ok(dist >= target.pillarRadius + CRAFT_RADIUS - 0.001);
  });

  test('靠近地标触发半径内返回对应地标，远离后返回 null', () => {
    const projects = WORLD_LANDMARKS[0];
    assert.ok(projects);
    const inside = findNearbyLandmark(projects.x + 3.5, projects.z);
    assert.equal(inside?.id, 'projects');
    const outside = findNearbyLandmark(0, 10);
    assert.equal(outside, null);
  });
});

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
