import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Business, officeBusinesses as businesses } from './businesses.ts';
import { projectToFrame, targetsFit } from './office-framing.ts';
import {
  buildOfficeInteractables,
  buildOfficeObstacles,
  CAMERA_SETTLE_FOV_EPS,
  CAMERA_SETTLE_POS_EPS,
  type CameraPose,
  type CameraPresetId,
  CEO_POS,
  CHAT_DRAWER_MAX_WIDTH,
  CHAT_DRAWER_VISIBLE_BAND,
  COMPUTER_POS,
  clampOrbitTarget,
  computeChatCameraPose,
  computeFreeFollowPose,
  computeOfficePresetPose,
  createInitialWalker,
  findNearestInteractable,
  frameInsetsFor,
  getDiscoverableIds,
  isCameraPoseSettled,
  isChatDrawerLayout,
  OFFICE_WALK_BOUNDS,
  ORBIT_MAX_DISTANCE,
  ORBIT_MAX_POLAR,
  ORBIT_MIN_DISTANCE,
  ORBIT_MIN_POLAR,
  ORBIT_TARGET_BOUNDS,
  PLAYER_RADIUS,
  presetFrameTargets,
  RECEPTION_POS,
  resolveOfficeCollision,
  resolveOfficeDesks,
  stepCameraPose,
  stepOfficeWalker,
  stopOfficeWalker,
} from './story-office-layout.ts';

describe('办公室布局、碰撞与交互判定', () => {
  test('槽位布局至少保留 4 个工位，已有业务入座且空槽位 business 为 null', () => {
    const slots = resolveOfficeDesks(businesses);
    assert.equal(slots.length, 4);
    assert.equal(slots[0]?.business?.id, businesses[0]?.id);
    assert.equal(slots[1]?.business?.id, businesses[1]?.id ?? null);
    assert.equal(slots[2]?.business, businesses[2] ?? null);
    assert.equal(slots[3]?.business, businesses[3] ?? null);
    assert.equal(slots[0]?.slotId, businesses[0]?.slotId ?? 'desk-1');
    assert.equal(slots[1]?.slotId, businesses[1]?.slotId ?? 'desk-2');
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
    for (const item of businesses) {
      assert.equal(ids.includes(`business:${item.id}`), true, item.id);
    }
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

  test('stopOfficeWalker 清零残留步行速度，后续无输入步进保持原位且 speed 为 0', () => {
    const slots = resolveOfficeDesks(businesses);
    const obstacles = buildOfficeObstacles(slots);
    const walker = createInitialWalker();
    for (let i = 0; i < 10; i++) {
      stepOfficeWalker(walker, { moveX: 1, moveZ: -1 }, null, 0.04, obstacles);
    }
    assert.equal(walker.speed > 0.08, true);

    const stoppedX = walker.x;
    const stoppedZ = walker.z;
    const stoppedYaw = walker.yaw;
    stopOfficeWalker(walker);
    stepOfficeWalker(walker, { moveX: 0, moveZ: 0 }, null, 1 / 60, obstacles);

    assert.deepEqual(walker, {
      x: stoppedX,
      z: stoppedZ,
      vx: 0,
      vz: 0,
      yaw: stoppedYaw,
      speed: 0,
    });
  });

  test('对话机位在宽屏将注视点右偏为 2D 对话面板留出空间', () => {
    const wide = computeChatCameraPose(1440 / 844, 1440);
    const narrow = computeChatCameraPose(390 / 844, 390);
    assert.equal(wide.lookAt[0] > narrow.lookAt[0], true);
  });

  test('对话抽屉布局断点严格对应 CSS 的 760px 宽度阈值', () => {
    assert.equal(isChatDrawerLayout(CHAT_DRAWER_MAX_WIDTH), true);
    assert.equal(isChatDrawerLayout(CHAT_DRAWER_MAX_WIDTH + 1), false);
  });

  test('宽 820 竖屏平板对话采用侧栏取景，小码落在右侧面板之外的左侧留白内', () => {
    const width = 820;
    const height = 1180;
    const aspect = width / height;
    const pose = computeChatCameraPose(aspect, width);
    const head = projectToFrame(pose, aspect, [CEO_POS.x, 1.85, CEO_POS.z]);
    const leftShoulder = projectToFrame(pose, aspect, [
      CEO_POS.x - 0.35,
      1.35,
      CEO_POS.z,
    ]);
    const rightShoulder = projectToFrame(pose, aspect, [
      CEO_POS.x + 0.35,
      1.35,
      CEO_POS.z,
    ]);
    // 侧栏宽 44vw，右侧面板占 [1 - 2 * 0.44, 1] = [0.12, 1]，左侧可见带为 [-1, 0.12]。
    const sidebarLeftEdge = 1 - 2 * 0.44;
    assert.equal(
      pose.lookAt[0] > CEO_POS.x &&
        head.x < 0 &&
        leftShoulder.x > -1 &&
        rightShoulder.x < sidebarLeftEdge,
      true,
    );
  });

  test('手机宽 390 等窄屏打开对话抽屉时前台小码头部与胸部落在可见带内', () => {
    const viewports = [
      [360, 684],
      [390, 788],
      [430, 876],
    ] as const;
    const outside = viewports.filter(([width, height]) => {
      const aspect = width / height;
      const pose = computeChatCameraPose(aspect, width);
      const head = projectToFrame(pose, aspect, [CEO_POS.x, 1.85, CEO_POS.z]);
      const chest = projectToFrame(pose, aspect, [CEO_POS.x, 1.35, CEO_POS.z]);
      return (
        pose.lookAt[0] !== CEO_POS.x ||
        head.y > CHAT_DRAWER_VISIBLE_BAND.top ||
        chest.y < CHAT_DRAWER_VISIBLE_BAND.bottom ||
        Math.abs(head.x) > 0.5
      );
    });
    assert.deepEqual(outside, []);
  });

  test('相机阻尼步进在 60fps 与 120fps 下均收敛到目标机位并吸附 fov', () => {
    const target: CameraPose = {
      position: [2.6, 2.25, 2.2],
      lookAt: [2.55, -0.3, -2.55],
      fov: 64,
    };
    for (const dt of [1 / 60, 1 / 120]) {
      let current: CameraPose = {
        position: [-0.85, 3.25, 6.25],
        lookAt: [0.1, 1.05, -1.25],
        fov: 43,
      };
      let settled = false;
      for (let i = 0; i < 300; i++) {
        const res = stepCameraPose(current, target, 6.2, dt);
        current = res.pose;
        if (res.settled) {
          settled = true;
          break;
        }
      }
      assert.equal(settled, true);
      assert.deepEqual(current, target);
      const idle = stepCameraPose(current, target, 6.2, dt);
      assert.equal(idle.settled && !idle.fovChanged, true);
    }
  });

  test('相机收敛判定在 fov 或位置超出阈值时返回 false，落入阈值内返回 true', () => {
    const target: CameraPose = {
      position: [1, 2, 3],
      lookAt: [0, 1, 0],
      fov: 50,
    };
    assert.equal(
      isCameraPoseSettled(
        { ...target, fov: target.fov - CAMERA_SETTLE_FOV_EPS - 0.01 },
        target,
      ),
      false,
    );
    assert.equal(
      isCameraPoseSettled(
        {
          ...target,
          position: [
            target.position[0] + CAMERA_SETTLE_POS_EPS + 0.005,
            target.position[1],
            target.position[2],
          ],
        },
        target,
      ),
      false,
    );
    assert.equal(
      isCameraPoseSettled(
        { ...target, fov: target.fov - CAMERA_SETTLE_FOV_EPS * 0.5 },
        target,
      ),
      true,
    );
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

  test('前台与咖啡角机位在各视口下不裁切悬挂的代码小桓招牌', () => {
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

  test('轨道极角与缩放距离限制防止转到底板下方或穿墙', () => {
    assert.equal(
      ORBIT_MIN_POLAR > 0 &&
        ORBIT_MAX_POLAR < Math.PI * 0.5 &&
        ORBIT_MIN_DISTANCE > 0 &&
        ORBIT_MAX_DISTANCE > ORBIT_MIN_DISTANCE,
      true,
    );
  });

  test('开放两侧边界夹取同时限制人物走动与轨道注视点不掉出底板', () => {
    const slots = resolveOfficeDesks(businesses);
    const obstacles = buildOfficeObstacles(slots);
    const openEdge = resolveOfficeCollision(50, 50, PLAYER_RADIUS, obstacles);
    assert.equal(
      openEdge.x <= OFFICE_WALK_BOUNDS.maxX - PLAYER_RADIUS &&
        openEdge.z <= OFFICE_WALK_BOUNDS.maxZ - PLAYER_RADIUS,
      true,
    );
    const target = clampOrbitTarget(50, 50);
    assert.equal(
      target.x === ORBIT_TARGET_BOUNDS.maxX &&
        target.z === ORBIT_TARGET_BOUNDS.maxZ,
      true,
    );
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
