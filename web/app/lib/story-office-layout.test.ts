import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Business, businesses } from './businesses.ts';
import { projectToFrame, targetsFit } from './office-framing.ts';
import {
  buildOfficeInteractables,
  buildOfficeObstacles,
  type CameraPresetId,
  CEO_POS,
  CHAT_DRAWER_VISIBLE_BAND,
  COMPUTER_POS,
  computeChatCameraPose,
  computeFreeFollowPose,
  computeOfficePresetPose,
  createInitialWalker,
  findNearestInteractable,
  frameInsetsFor,
  getDiscoverableIds,
  OFFICE_WALK_BOUNDS,
  PLAYER_RADIUS,
  presetFrameTargets,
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

  test('手机竖屏打开对话抽屉时前台数字分身头部与胸部落在可见带内', () => {
    const aspects = [360 / 684, 390 / 788, 430 / 876];
    const outside = aspects.filter((aspect) => {
      const pose = computeChatCameraPose(aspect);
      const head = projectToFrame(pose, aspect, [CEO_POS.x, 1.85, CEO_POS.z]);
      const chest = projectToFrame(pose, aspect, [CEO_POS.x, 1.35, CEO_POS.z]);
      return (
        head.y > CHAT_DRAWER_VISIBLE_BAND.top ||
        chest.y < CHAT_DRAWER_VISIBLE_BAND.bottom ||
        Math.abs(head.x) > 0.5
      );
    });
    assert.deepEqual(outside, []);
  });

  test('固定机位三组预设在手机竖屏与桌面横屏均完整容纳对应目标', () => {
    const slots = resolveOfficeDesks(businesses);
    const presets: CameraPresetId[] = ['overview', 'desks', 'reception'];
    const aspects = [360 / 684, 390 / 788, 430 / 876, 1024 / 712, 1440 / 844];
    const failed: string[] = [];
    for (const aspect of aspects) {
      for (const preset of presets) {
        const pose = computeOfficePresetPose(preset, aspect, slots);
        const ok = targetsFit(
          pose,
          aspect,
          presetFrameTargets(preset, slots),
          frameInsetsFor(aspect),
        );
        if (!ok) failed.push(`${preset}@${aspect.toFixed(2)}`);
      }
    }
    assert.deepEqual(failed, []);
  });

  test('前台与咖啡角机位在各视口下不裁切悬挂的 SONG-ZH 招牌', () => {
    const slots = resolveOfficeDesks(businesses);
    const signCorners = [
      [1.05, 3.86, -5.22] as const,
      [4.55, 3.86, -5.22] as const,
      [1.05, 2.84, -5.22] as const,
      [4.55, 2.84, -5.22] as const,
    ];
    const aspects = [360 / 684, 390 / 788, 430 / 876, 1024 / 712, 1440 / 844];
    const clipped = aspects.filter((aspect) => {
      const pose = computeOfficePresetPose('reception', aspect, slots);
      const topLimit = 1 - 2 * frameInsetsFor(aspect).top;
      return signCorners.some((corner) => {
        const p = projectToFrame(pose, aspect, corner);
        return Math.abs(p.x) > 0.96 || p.y > topLimit || p.y < -0.9;
      });
    });
    assert.deepEqual(clipped, []);
  });

  test('自由模式默认跟随镜头在手机竖屏出生点能完整看到前台人偶与电脑', () => {
    const walker = createInitialWalker();
    const aspects = [360 / 684, 390 / 788, 430 / 876];
    const clipped = aspects.filter((aspect) => {
      const pose = computeFreeFollowPose(walker, aspect);
      const ceo = projectToFrame(pose, aspect, [CEO_POS.x, 1.45, CEO_POS.z]);
      const comp = projectToFrame(pose, aspect, [
        COMPUTER_POS.x,
        COMPUTER_POS.y + 0.39,
        COMPUTER_POS.z,
      ]);
      return (
        Math.abs(ceo.x) > 0.85 ||
        Math.abs(comp.x) > 0.92 ||
        ceo.depth <= 0 ||
        comp.depth <= 0
      );
    });
    assert.deepEqual(clipped, []);
  });
});
