import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CRAFT_RADIUS,
  createInitialCraftState,
  findNearbyLandmark,
  normalizeDriveInput,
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
