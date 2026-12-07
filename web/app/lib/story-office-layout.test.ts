import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Business, businesses } from './businesses.ts';
import {
  buildOfficeInteractables,
  buildOfficeObstacles,
  computeChatCameraPose,
  createInitialWalker,
  findNearestInteractable,
  getDiscoverableIds,
  OFFICE_WALK_BOUNDS,
  PLAYER_RADIUS,
  RECEPTION_POS,
  resolveOfficeCollision,
  resolveOfficeDesks,
  stepOfficeWalker,
} from './story-office-layout.ts';

describe('办公室布局、碰撞与交互判定', () => {
  test('槽位布局至少保留 4 个工位，已有业务入座且空槽位 business 为 null', () => {
    const slots = resolveOfficeDesks(businesses);
    assert.equal(slots.length, 4);
    assert.equal(slots[0]?.business?.id, 'invest-path-sim');
    assert.equal(slots[1]?.business?.id, 'app-launch-kit');
    assert.equal(slots[2]?.business, null);
    assert.equal(slots[3]?.business, null);
  });

  test('缺省 desk 字段的业务回退到默认槽位坐标和合法颜色', () => {
    const bare: Business = {
      ...(businesses[0] as Business),
      id: 'demo-biz',
      desk: undefined,
    };
    const slots = resolveOfficeDesks([bare]);
    assert.equal(slots[0]?.business?.id, 'demo-biz');
    assert.equal(Number.isFinite(slots[0]?.x), true);
    assert.equal(slots[0]?.color.startsWith('#'), true);
  });

  test('可发现物清单包含委托信、全部业务、前台、电脑、咖啡机与轻彩蛋', () => {
    const ids = getDiscoverableIds(businesses);
    assert.equal(ids.includes('letter'), true);
    assert.equal(ids.includes('business:invest-path-sim'), true);
    assert.equal(ids.includes('business:app-launch-kit'), true);
    assert.equal(ids.includes('frontdesk'), true);
    assert.equal(ids.includes('computer'), true);
    assert.equal(ids.includes('coffee'), true);
    assert.equal(ids.includes('easter:github-wall'), true);
    assert.equal(ids.includes('easter:window-plant'), true);
  });

  test('AABB 碰撞阻止穿墙并把访客推出前台障碍物', () => {
    const slots = resolveOfficeDesks(businesses);
    const obstacles = buildOfficeObstacles(slots);

    const wallClamped = resolveOfficeCollision(
      99,
      -99,
      PLAYER_RADIUS,
      obstacles,
    );
    assert.equal(
      wallClamped.x <= OFFICE_WALK_BOUNDS.maxX - PLAYER_RADIUS,
      true,
    );
    assert.equal(
      wallClamped.z >= OFFICE_WALK_BOUNDS.minZ + PLAYER_RADIUS,
      true,
    );

    const pushed = resolveOfficeCollision(
      RECEPTION_POS.x,
      RECEPTION_POS.z,
      PLAYER_RADIUS,
      obstacles,
    );
    const insideReception =
      pushed.x > 1.45 && pushed.x < 4.95 && pushed.z > -3.05 && pushed.z < -1.1;
    assert.equal(insideReception, false);
  });

  test('近距交互判定返回触发半径内最近的对象，远离时返回 null', () => {
    const slots = resolveOfficeDesks(businesses);
    const interactables = buildOfficeInteractables(slots);

    const nearFront = findNearestInteractable(2.55, -0.3, interactables);
    assert.equal(nearFront?.id, 'frontdesk');

    const nearCoffee = findNearestInteractable(5.4, 1.75, interactables);
    assert.equal(nearCoffee?.id, 'coffee');

    const farAway = findNearestInteractable(0.5, 4.9, interactables);
    assert.equal(farAway, null);
  });

  test('自动寻路步行能够平滑抵达目标点', () => {
    const slots = resolveOfficeDesks(businesses);
    const obstacles = buildOfficeObstacles(slots);
    const walker = createInitialWalker();
    const target = { x: 1.5, z: 2.2 };
    let arrived = false;
    for (let i = 0; i < 120; i++) {
      const res = stepOfficeWalker(
        walker,
        { moveX: 0, moveZ: 0 },
        target,
        0.04,
        obstacles,
      );
      if (res.arrived) {
        arrived = true;
        break;
      }
    }
    assert.equal(arrived, true);
    assert.equal(
      Math.hypot(walker.x - target.x, walker.z - target.z) < 0.4,
      true,
    );
  });

  test('对话机位在宽屏将注视点右偏为 2D 对话面板留出空间', () => {
    const wide = computeChatCameraPose(16 / 10);
    const narrow = computeChatCameraPose(390 / 844);
    assert.equal(wide.lookAt[0] > narrow.lookAt[0], true);
  });
});
