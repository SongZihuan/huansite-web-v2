import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { officeBusinesses as businesses } from './businesses.ts';
import {
  behindYawForFacing,
  clampFollowPitch,
  clampFollowSegment,
  computeFollowFov,
  computeInputWorldHeading,
  computeOrbitHandoffLimits,
  createFollowCameraState,
  dampAngle,
  FOLLOW_AUTO_ALIGN_DELAY_S,
  FOLLOW_CAMERA_BOUNDS,
  FOLLOW_DEFAULT_PITCH,
  FOLLOW_DISTANCE,
  FOLLOW_INITIAL_FACING_YAW,
  FOLLOW_LOOK_Y,
  FOLLOW_MAX_PITCH,
  FOLLOW_MIN_CAM_Y,
  FOLLOW_MIN_PITCH,
  FOLLOW_TALL_FOV,
  FOLLOW_WIDE_FOV,
  followStateToCameraPose,
  isOrbitUserDrag,
  normalizeAngle,
  type OrbitLimits,
  ratchetOrbitLimitsInPlace,
  resetFollowCameraBehind,
  resolveOrbitInteractionChange,
  resolveOrbitLimitsForPose,
  resolveWalkReferenceYaw,
  shortestAngleDelta,
  shouldAutoAlignFollowYaw,
  shouldStartOrbitPresetTransition,
  stepFollowCamera,
} from './follow-camera.ts';
import { CLICK_MAX_DISTANCE_PX } from './pointer-gesture.ts';
import {
  type CameraPose,
  computeBusinessFocusPose,
  computeOfficePresetPose,
  createInitialWalker,
  OFFICE_CAMERA_PRESETS,
  OFFICE_SPAWN_X,
  OFFICE_SPAWN_Z,
  ORBIT_MAX_DISTANCE,
  ORBIT_MAX_POLAR,
  ORBIT_MIN_DISTANCE,
  ORBIT_MIN_POLAR,
  resolveOfficeDesks,
  stepCameraPose,
  stepOfficeWalker,
} from './story-office-layout.ts';

describe('第三人称跟随相机纯函数', () => {
  test('出生点初始跟随位姿位于小人正后偏上，距离与高度落入建议区间', () => {
    const state = createFollowCameraState(
      OFFICE_SPAWN_X,
      OFFICE_SPAWN_Z,
      FOLLOW_INITIAL_FACING_YAW,
    );
    const dist3d = Math.hypot(
      state.camX - state.lookX,
      state.camY - state.lookY,
      state.camZ - state.lookZ,
    );
    assert.equal(dist3d >= 3.2 && dist3d <= 4.2, true);
    // 站姿人偶头顶约 1.90m，相机应高出头顶 1.4–1.8m
    assert.equal(state.camY >= 3.3 && state.camY <= 3.7, true);
    assert.equal(state.lookY, FOLLOW_LOOK_Y);
    // 玩家面向 -Z，相机位于其正后方 +Z
    assert.equal(state.camZ > OFFICE_SPAWN_Z, true);
  });

  test('偏航角最短弧差值跨越 ±π 边界时不绕远圈', () => {
    const from = (170 * Math.PI) / 180;
    const to = (-170 * Math.PI) / 180;
    const delta = shortestAngleDelta(from, to);
    assert.equal(Math.abs(delta - (20 * Math.PI) / 180) < 1e-6, true);

    const next = dampAngle(from, to, 6, 0.05);
    // 向 +π 方向跨过，而非反向往 0 退回
    assert.equal(
      Math.abs(shortestAngleDelta(next, to)) < Math.abs(delta),
      true,
    );
  });

  test('行进方向变化时相机偏航平滑转到小人背后，停下后保持当前跟随视角不弹回', () => {
    const state = createFollowCameraState(0, 0, Math.PI);
    // 玩家向右（+X，facingYaw = π/2）持续行走，相机背后目标应为 -π/2
    const walkFacing = Math.PI / 2;
    const targetBehind = behindYawForFacing(walkFacing);
    let px = 0;
    for (let i = 0; i < 90; i++) {
      px += 0.05;
      stepFollowCamera(state, {
        playerX: px,
        playerZ: 0,
        playerFacingYaw: walkFacing,
        playerSpeed: 3.5,
        dt: 0.03,
      });
    }
    assert.equal(
      Math.abs(shortestAngleDelta(state.yaw, targetBehind)) < 0.1,
      true,
    );
    const stoppedYaw = state.yaw;
    const stoppedCamY = state.camY;

    // 停下后推进多帧，相机仍保持跟随在人物身后，不弹回俯视
    for (let i = 0; i < 40; i++) {
      stepFollowCamera(state, {
        playerX: px,
        playerZ: 0,
        playerFacingYaw: walkFacing,
        playerSpeed: 0,
        dt: 0.03,
      });
    }
    assert.equal(Math.abs(state.yaw - stoppedYaw) < 1e-5, true);
    assert.equal(Math.abs(state.camY - stoppedCamY) < 0.05, true);
  });

  test('手动拖动期间暂停自动回正，松手后延迟约 1 秒再恢复自动对齐', () => {
    const state = createFollowCameraState(0, 0, Math.PI);
    // 拖动偏航到 +1.1 弧度并向下拖转俯仰
    stepFollowCamera(state, {
      playerX: 0,
      playerZ: 0,
      playerFacingYaw: Math.PI,
      playerSpeed: 3.0,
      dt: 0.03,
      manualDeltaYaw: 1.1,
      manualDeltaPitch: 0.2,
      dragging: true,
    });
    const yawAfterDrag = state.yaw;
    assert.equal(Math.abs(yawAfterDrag - 1.1) < 1e-6, true);
    assert.equal(state.autoAlignCooldownS, FOLLOW_AUTO_ALIGN_DELAY_S);

    // 继续按住拖动且小人行走，偏航保持手动值，不被自动回正抢走
    for (let i = 0; i < 10; i++) {
      stepFollowCamera(state, {
        playerX: 0,
        playerZ: -i * 0.1,
        playerFacingYaw: Math.PI,
        playerSpeed: 3.0,
        dt: 0.03,
        dragging: true,
      });
    }
    assert.equal(Math.abs(state.yaw - yawAfterDrag) < 1e-6, true);

    // 松手后 0.8 秒内（< 1 秒）仍保持手动偏航
    for (let i = 0; i < 20; i++) {
      stepFollowCamera(state, {
        playerX: 0,
        playerZ: -1 - i * 0.05,
        playerFacingYaw: Math.PI,
        playerSpeed: 3.0,
        dt: 0.04,
        dragging: false,
      });
    }
    assert.equal(Math.abs(state.yaw - yawAfterDrag) < 1e-6, true);

    // 超过 1 秒冷却后继续行走，偏航开始缓慢向背后（0 rad）对齐
    for (let i = 0; i < 25; i++) {
      stepFollowCamera(state, {
        playerX: 0,
        playerZ: -2 - i * 0.05,
        playerFacingYaw: Math.PI,
        playerSpeed: 3.0,
        dt: 0.04,
        dragging: false,
      });
    }
    assert.equal(Math.abs(state.yaw) < Math.abs(yawAfterDrag) - 0.15, true);
  });

  test('手动俯仰角被严格夹取在安全范围内', () => {
    assert.equal(clampFollowPitch(-2), FOLLOW_MIN_PITCH);
    assert.equal(clampFollowPitch(3), FOLLOW_MAX_PITCH);

    const state = createFollowCameraState(0, 0, Math.PI);
    stepFollowCamera(state, {
      playerX: 0,
      playerZ: 0,
      playerFacingYaw: Math.PI,
      playerSpeed: 0,
      dt: 0.016,
      manualDeltaPitch: -5,
      dragging: true,
    });
    assert.equal(state.pitch, FOLLOW_MIN_PITCH);
    assert.equal(state.camY >= FOLLOW_MIN_CAM_Y, true);
  });

  test('靠近左侧墙与后侧窗墙时沿视线拉近距离，相机位置始终留在墙内安全边界内', () => {
    const state = createFollowCameraState(-7.0, -3.8, Math.PI / 2);
    // 玩家面向 +X，相机试图放在左墙外侧（x ≈ -7.0 - 3.2 = -10.2）
    assert.equal(state.camX >= FOLLOW_CAMERA_BOUNDS.minX, true);
    assert.equal(state.distance < FOLLOW_DISTANCE * 0.5, true);
    assert.equal(state.camY >= FOLLOW_MIN_CAM_Y, true);

    // 转向面向 +Z（朝向大厅前侧），相机试图退进后侧窗墙（z ≈ -3.8 - 3.2 = -7.0）
    resetFollowCameraBehind(state, -7.0, -3.8, 0);
    assert.equal(state.camZ >= FOLLOW_CAMERA_BOUNDS.minZ, true);
    assert.equal(state.distance < FOLLOW_DISTANCE * 0.6, true);
  });

  test('开放两侧外沿也受边界约束，不偏离剖面模型靠近外侧城市楼群', () => {
    const seg = clampFollowSegment(6.5, 4.5, 4, 5, FOLLOW_CAMERA_BOUNDS);
    assert.equal(seg > 0 && seg < 1, true);

    const state = createFollowCameraState(6.9, 4.7, -Math.PI * 0.75);
    assert.equal(
      state.camX <= FOLLOW_CAMERA_BOUNDS.maxX &&
        state.camZ <= FOLLOW_CAMERA_BOUNDS.maxZ,
      true,
    );
  });

  test('视场角随纵横比自适应：宽屏紧凑、手机竖屏略宽', () => {
    assert.equal(computeFollowFov(1440 / 900), FOLLOW_WIDE_FOV);
    assert.equal(computeFollowFov(390 / 844), FOLLOW_TALL_FOV);
    const pose = followStateToCameraPose(
      createFollowCameraState(0, 0, Math.PI),
      1440 / 900,
    );
    assert.equal(pose.fov, FOLLOW_WIDE_FOV);
    assert.equal(normalizeAngle(Math.PI * 3), Math.PI);
    assert.equal(FOLLOW_DEFAULT_PITCH >= FOLLOW_MIN_PITCH, true);
  });

  test('按住后退（S）持续走动并松手停下时，相机偏航完全不转动', () => {
    assert.equal(shouldAutoAlignFollowYaw(0, 1, false), false);
    assert.equal(shouldAutoAlignFollowYaw(0.7, 0.7, false), false);

    const walker = createInitialWalker();
    walker.x = 0;
    walker.z = -1;
    const state = createFollowCameraState(walker.x, walker.z, Math.PI);
    const startYaw = state.yaw;
    let moveRefYaw = state.yaw;
    let prevX = 0;
    let prevZ = 0;
    let facing = Math.PI;

    // 模拟连续按住 S 走动 4.5 秒（150 帧 × 0.03s）
    for (let i = 0; i < 150; i++) {
      const moveX = 0;
      const moveZ = 1;
      const allow = shouldAutoAlignFollowYaw(moveX, moveZ, false);
      moveRefYaw = resolveWalkReferenceYaw(
        moveRefYaw,
        state.yaw,
        moveX,
        moveZ,
        prevX,
        prevZ,
        false,
        allow,
      );
      prevX = moveX;
      prevZ = moveZ;
      walker.yaw = moveRefYaw;
      stepOfficeWalker(walker, { moveX, moveZ }, null, 0.03, []);
      const heading = computeInputWorldHeading(moveX, moveZ, moveRefYaw);
      if (heading !== null) facing = dampAngle(facing, heading, 12, 0.03);
      stepFollowCamera(state, {
        playerX: walker.x,
        playerZ: walker.z,
        playerFacingYaw: heading ?? facing,
        playerSpeed: walker.speed,
        dt: 0.03,
        moveX,
        moveZ,
        hasWalkTarget: false,
      });
    }
    assert.equal(
      Math.abs(shortestAngleDelta(state.yaw, startYaw)) < 1e-6,
      true,
    );
    assert.equal(walker.z > 1, true);

    // 松开 S 惯性停下期间，相机偏航仍不回正晃动
    for (let i = 0; i < 40; i++) {
      stepOfficeWalker(walker, { moveX: 0, moveZ: 0 }, null, 0.03, []);
      stepFollowCamera(state, {
        playerX: walker.x,
        playerZ: walker.z,
        playerFacingYaw: facing,
        playerSpeed: walker.speed,
        dt: 0.03,
        moveX: 0,
        moveZ: 0,
        hasWalkTarget: false,
      });
    }
    assert.equal(
      Math.abs(shortestAngleDelta(state.yaw, startYaw)) < 1e-6,
      true,
    );
  });

  test('按住左右横移（A/D）持续走动时，相机偏航保持稳定不持续转圈', () => {
    assert.equal(shouldAutoAlignFollowYaw(1, 0, false), false);
    assert.equal(shouldAutoAlignFollowYaw(-1, 0, false), false);

    for (const moveX of [1, -1]) {
      const walker = createInitialWalker();
      walker.x = 0;
      walker.z = 0;
      const state = createFollowCameraState(walker.x, walker.z, Math.PI);
      const startYaw = state.yaw;
      let moveRefYaw = state.yaw;
      let prevX = 0;
      let prevZ = 0;
      let facing = Math.PI;

      // 连续横移 4.5 秒（150 帧 × 0.03s）
      for (let i = 0; i < 150; i++) {
        const moveZ = 0;
        const allow = shouldAutoAlignFollowYaw(moveX, moveZ, false);
        moveRefYaw = resolveWalkReferenceYaw(
          moveRefYaw,
          state.yaw,
          moveX,
          moveZ,
          prevX,
          prevZ,
          false,
          allow,
        );
        prevX = moveX;
        prevZ = moveZ;
        walker.yaw = moveRefYaw;
        stepOfficeWalker(walker, { moveX, moveZ }, null, 0.03, []);
        const heading = computeInputWorldHeading(moveX, moveZ, moveRefYaw);
        if (heading !== null) facing = dampAngle(facing, heading, 12, 0.03);
        stepFollowCamera(state, {
          playerX: walker.x,
          playerZ: walker.z,
          playerFacingYaw: heading ?? facing,
          playerSpeed: walker.speed,
          dt: 0.03,
          moveX,
          moveZ,
          hasWalkTarget: false,
        });
      }
      assert.equal(
        Math.abs(shortestAngleDelta(state.yaw, startYaw)) < 1e-6,
        true,
      );
      assert.equal(Math.sign(walker.x), moveX);
    }
  });

  test('按住前进（W）与前斜向（W+D）时相机柔和回正到小人背后且不会无限转圈', () => {
    assert.equal(shouldAutoAlignFollowYaw(0, -1, false), true);
    assert.equal(shouldAutoAlignFollowYaw(1, -1, false), true);
    assert.equal(shouldAutoAlignFollowYaw(0, 0, true), true);

    // 1) 前斜向 W+D：参考偏航锁定在输入起始相机偏航，相机柔和转 45° 到背后后收敛不再转圈
    const walker = createInitialWalker();
    walker.x = -2;
    walker.z = 2;
    const state = createFollowCameraState(walker.x, walker.z, Math.PI);
    let moveRefYaw = state.yaw;
    let prevX = 0;
    let prevZ = 0;
    const expectedBehind = behindYawForFacing((3 * Math.PI) / 4);

    for (let i = 0; i < 160; i++) {
      const moveX = 1;
      const moveZ = -1;
      const allow = shouldAutoAlignFollowYaw(moveX, moveZ, false);
      moveRefYaw = resolveWalkReferenceYaw(
        moveRefYaw,
        state.yaw,
        moveX,
        moveZ,
        prevX,
        prevZ,
        false,
        allow,
      );
      prevX = moveX;
      prevZ = moveZ;
      walker.yaw = moveRefYaw;
      stepOfficeWalker(walker, { moveX, moveZ }, null, 0.03, []);
      const heading = computeInputWorldHeading(moveX, moveZ, moveRefYaw);
      stepFollowCamera(state, {
        playerX: walker.x,
        playerZ: walker.z,
        playerFacingYaw: heading ?? Math.PI,
        playerSpeed: walker.speed,
        dt: 0.03,
        moveX,
        moveZ,
        hasWalkTarget: false,
      });
    }
    assert.equal(
      Math.abs(shortestAngleDelta(state.yaw, expectedBehind)) < 0.05,
      true,
    );

    // 2) 纯前进输入在相机偏离人物背后时柔和回正到背后
    const stateFwd = createFollowCameraState(0, 0, Math.PI);
    stateFwd.yaw = 0.85;
    for (let i = 0; i < 90; i++) {
      stepFollowCamera(stateFwd, {
        playerX: 0,
        playerZ: -i * 0.05,
        playerFacingYaw: Math.PI,
        playerSpeed: 3.5,
        dt: 0.03,
        moveX: 0,
        moveZ: -1,
      });
    }
    assert.equal(Math.abs(shortestAngleDelta(stateFwd.yaw, 0)) < 0.08, true);
  });

  test('手动拖动后延迟回正仅对前进或自动寻路生效，后退与横移在冷却结束后也不回正', () => {
    const state = createFollowCameraState(0, 0, Math.PI);
    stepFollowCamera(state, {
      playerX: 0,
      playerZ: 0,
      playerFacingYaw: Math.PI,
      playerSpeed: 3.0,
      dt: 0.03,
      manualDeltaYaw: 0.9,
      dragging: true,
      moveX: 0,
      moveZ: -1,
    });
    const draggedYaw = state.yaw;

    // 冷却期内（0.8s < 1s）即使前进也不回正
    for (let i = 0; i < 20; i++) {
      stepFollowCamera(state, {
        playerX: 0,
        playerZ: -i * 0.05,
        playerFacingYaw: Math.PI,
        playerSpeed: 3.0,
        dt: 0.04,
        dragging: false,
        moveX: 0,
        moveZ: -1,
      });
    }
    assert.equal(Math.abs(state.yaw - draggedYaw) < 1e-6, true);

    // 冷却结束后若改为后退或横移，仍保持手动偏航
    for (let i = 0; i < 30; i++) {
      stepFollowCamera(state, {
        playerX: 0,
        playerZ: i * 0.05,
        playerFacingYaw: 0,
        playerSpeed: 3.0,
        dt: 0.04,
        dragging: false,
        moveX: 0,
        moveZ: 1,
      });
    }
    assert.equal(Math.abs(state.yaw - draggedYaw) < 1e-6, true);

    // 切回前进（W）后立即开始柔和回正到人物背后
    for (let i = 0; i < 25; i++) {
      stepFollowCamera(state, {
        playerX: 0,
        playerZ: -i * 0.05,
        playerFacingYaw: Math.PI,
        playerSpeed: 3.0,
        dt: 0.04,
        dragging: false,
        moveX: 0,
        moveZ: -1,
      });
    }
    assert.equal(Math.abs(state.yaw) < Math.abs(draggedYaw) - 0.15, true);
  });

  test('第三人称切回俯视全景时 OrbitControls 交接限幅包络当前位姿，首帧不跳变且过渡后恢复默认限幅', () => {
    const baseLimits: OrbitLimits = {
      minDistance: ORBIT_MIN_DISTANCE,
      maxDistance: ORBIT_MAX_DISTANCE,
      minPolarAngle: ORBIT_MIN_POLAR,
      maxPolarAngle: ORBIT_MAX_POLAR,
    };
    // 贴墙近距第三人称状态（距离 < 5.5m 且极角可能小于 0.15π）
    const state = createFollowCameraState(-7.1, -3.9, Math.PI / 2);
    const startPose = followStateToCameraPose(state, 1440 / 900);
    const handoff = computeOrbitHandoffLimits(
      startPose.position,
      startPose.lookAt,
      baseLimits,
    );

    // 模拟 OrbitControls.update() 对当前球坐标 (radius, polar) 的夹取：结果应与原位置完全一致
    const dx = startPose.position[0] - startPose.lookAt[0];
    const dy = startPose.position[1] - startPose.lookAt[1];
    const dz = startPose.position[2] - startPose.lookAt[2];
    const dist = Math.hypot(dx, dy, dz);
    const polar = Math.acos(dy / dist);
    const clampedDist = Math.max(
      handoff.minDistance,
      Math.min(handoff.maxDistance, dist),
    );
    const clampedPolar = Math.max(
      handoff.minPolarAngle,
      Math.min(handoff.maxPolarAngle, polar),
    );
    assert.equal(Math.abs(clampedDist - dist) < 1e-6, true);
    assert.equal(Math.abs(clampedPolar - polar) < 1e-6, true);
    assert.equal(handoff.minDistance < ORBIT_MIN_DISTANCE, true);

    // 沿预设过渡到俯视全景：首步严格按阻尼比例从当前位置平滑起步，收敛后限幅自然恢复默认值
    const overview = OFFICE_CAMERA_PRESETS.overview.wide;
    let current = startPose;
    const totalDist = Math.hypot(
      overview.position[0] - startPose.position[0],
      overview.position[1] - startPose.position[1],
      overview.position[2] - startPose.position[2],
    );
    const dt = 0.016;
    const firstStep = stepCameraPose(current, overview, 6.2, dt);
    const firstJump = Math.hypot(
      firstStep.pose.position[0] - startPose.position[0],
      firstStep.pose.position[1] - startPose.position[1],
      firstStep.pose.position[2] - startPose.position[2],
    );
    const expectedAlpha = 1 - Math.exp(-6.2 * dt);
    assert.equal(Math.abs(firstJump - totalDist * expectedAlpha) < 1e-4, true);

    for (let i = 0; i < 120; i++) {
      current = stepCameraPose(current, overview, 6.2, 0.02).pose;
    }
    const endLimits = computeOrbitHandoffLimits(
      current.position,
      current.lookAt,
      baseLimits,
    );
    assert.deepEqual(endLimits, baseLimits);
  });

  test('过渡中途被拖拽打断后，轨道限幅仅随拉远单调收紧回默认值而不反向跳变', () => {
    const baseLimits: OrbitLimits = {
      minDistance: ORBIT_MIN_DISTANCE,
      maxDistance: ORBIT_MAX_DISTANCE,
      minPolarAngle: ORBIT_MIN_POLAR,
      maxPolarAngle: ORBIT_MAX_POLAR,
    };
    const active: OrbitLimits = {
      minDistance: 3.8,
      maxDistance: ORBIT_MAX_DISTANCE,
      minPolarAngle: 0.35,
      maxPolarAngle: ORBIT_MAX_POLAR,
    };

    // 拉远到 4.6m 时 minDistance 收紧到 4.6m，仍不大于当前距离
    ratchetOrbitLimitsInPlace(4.6, 0.42, baseLimits, active);
    assert.equal(active.minDistance, 4.6);
    assert.equal(active.minPolarAngle, 0.42);

    // 继续拉远超过默认最小距离与极角后，恢复为严格默认限幅
    ratchetOrbitLimitsInPlace(7.0, 0.8, baseLimits, active);
    assert.deepEqual(active, baseLimits);
  });

  test('近景聚焦或小于默认 minDistance 的预设落定后，有效限幅包络预设位姿不被弹回', () => {
    const baseLimits: OrbitLimits = {
      minDistance: ORBIT_MIN_DISTANCE,
      maxDistance: ORBIT_MAX_DISTANCE,
      minPolarAngle: ORBIT_MIN_POLAR,
      maxPolarAngle: ORBIT_MAX_POLAR,
    };
    const desks = resolveOfficeDesks(businesses);
    const firstSlot = desks[0];
    assert.ok(firstSlot);

    // 业务工位聚焦推近机位距离约 2.75m（小于 ORBIT_MIN_DISTANCE = 5.5m）
    const focusPose = computeBusinessFocusPose(firstSlot);
    const dx = focusPose.position[0] - focusPose.lookAt[0];
    const dy = focusPose.position[1] - focusPose.lookAt[1];
    const dz = focusPose.position[2] - focusPose.lookAt[2];
    const focusDist = Math.hypot(dx, dy, dz);
    const focusPolar = Math.acos(dy / focusDist);
    assert.equal(focusDist < ORBIT_MIN_DISTANCE, true);

    const limits = resolveOrbitLimitsForPose(focusPose, baseLimits);
    assert.equal(limits.minDistance <= focusDist, true);
    assert.equal(limits.maxDistance, ORBIT_MAX_DISTANCE);
    assert.equal(
      focusPolar >= limits.minPolarAngle && focusPolar <= limits.maxPolarAngle,
      true,
    );

    // 模拟落定后首帧 OrbitControls.update() 与空闲帧 ratchet：保持原距离不被推出
    const clampedDist = Math.max(
      limits.minDistance,
      Math.min(limits.maxDistance, focusDist),
    );
    assert.equal(Math.abs(clampedDist - focusDist) < 1e-6, true);
    ratchetOrbitLimitsInPlace(focusDist, focusPolar, baseLimits, limits);
    assert.equal(Math.abs(limits.minDistance - focusDist) < 1e-6, true);

    // 用户之后手动拉远到常规范围，minDistance 才单调收紧回 ORBIT_MIN_DISTANCE
    ratchetOrbitLimitsInPlace(6.2, focusPolar, baseLimits, limits);
    assert.equal(limits.minDistance, ORBIT_MIN_DISTANCE);
  });

  test('超出默认距离或极角边界的任意近/远预设均被限幅包络，常规预设保持默认限幅', () => {
    const baseLimits: OrbitLimits = {
      minDistance: ORBIT_MIN_DISTANCE,
      maxDistance: ORBIT_MAX_DISTANCE,
      minPolarAngle: ORBIT_MIN_POLAR,
      maxPolarAngle: ORBIT_MAX_POLAR,
    };
    const closePose: CameraPose = {
      position: [0, 0.25, 3.6],
      lookAt: [0, 0, 0],
      fov: 42,
    };
    const closeDist = Math.hypot(0, 0.25, 3.6);
    const closePolar = Math.acos(0.25 / closeDist);
    const closeLimits = resolveOrbitLimitsForPose(closePose, baseLimits);
    assert.equal(closeLimits.minDistance <= closeDist, true);
    assert.equal(closeLimits.maxPolarAngle >= closePolar, true);

    const farPose: CameraPose = {
      position: [20, 20, 20],
      lookAt: [0, 0, 0],
      fov: 42,
    };
    const farDist = Math.hypot(20, 20, 20);
    const farLimits = resolveOrbitLimitsForPose(farPose, baseLimits);
    assert.equal(farLimits.maxDistance >= farDist, true);
    assert.equal(farLimits.minDistance, ORBIT_MIN_DISTANCE);

    const desks = resolveOfficeDesks(businesses);
    for (const preset of ['overview', 'desks', 'reception'] as const) {
      const pose = computeOfficePresetPose(preset, 1440 / 900, desks);
      const dist = Math.hypot(
        pose.position[0] - pose.lookAt[0],
        pose.position[1] - pose.lookAt[1],
        pose.position[2] - pose.lookAt[2],
      );
      const presetLimits = resolveOrbitLimitsForPose(pose, baseLimits);
      assert.equal(
        dist >= presetLimits.minDistance && dist <= presetLimits.maxDistance,
        true,
      );
    }
    assert.deepEqual(
      resolveOrbitLimitsForPose(
        OFFICE_CAMERA_PRESETS.overview.wide,
        baseLimits,
      ),
      baseLimits,
    );
  });

  test('俯视全景下已手动旋转过视角时，仅视口尺寸变化不触发回到预设的过渡', () => {
    assert.equal(
      shouldStartOrbitPresetTransition({
        userOrbited: true,
        stageChanged: false,
        controlModeChanged: false,
        presetChanged: false,
        focusChanged: false,
      }),
      false,
    );
  });

  test('俯视全景下未手动转过视角时，尺寸变化仍允许按新宽高比重新取景', () => {
    assert.equal(
      shouldStartOrbitPresetTransition({
        userOrbited: false,
        stageChanged: false,
        controlModeChanged: false,
        presetChanged: false,
        focusChanged: false,
      }),
      true,
    );
  });

  test('俯视全景下即使手动转过视角，切换预设、模式、阶段或聚焦目标时仍启动过渡', () => {
    assert.equal(
      shouldStartOrbitPresetTransition({
        userOrbited: true,
        stageChanged: false,
        controlModeChanged: false,
        presetChanged: true,
        focusChanged: false,
      }),
      true,
    );
    assert.equal(
      shouldStartOrbitPresetTransition({
        userOrbited: true,
        stageChanged: false,
        controlModeChanged: true,
        presetChanged: false,
        focusChanged: false,
      }),
      true,
    );
    assert.equal(
      shouldStartOrbitPresetTransition({
        userOrbited: true,
        stageChanged: true,
        controlModeChanged: false,
        presetChanged: false,
        focusChanged: false,
      }),
      true,
    );
    assert.equal(
      shouldStartOrbitPresetTransition({
        userOrbited: true,
        stageChanged: false,
        controlModeChanged: false,
        presetChanged: false,
        focusChanged: true,
      }),
      true,
    );
  });

  test('isOrbitUserDrag：点击抖动 3px 不算用户拖动', () => {
    assert.equal(
      isOrbitUserDrag({
        startX: 500,
        startY: 400,
        currentX: 503,
        currentY: 400,
        wheel: false,
        pinch: false,
      }),
      false,
    );
  });

  test('isOrbitUserDrag：位移恰好等于 CLICK_MAX_DISTANCE_PX（6px）仍不算用户拖动', () => {
    assert.equal(
      isOrbitUserDrag({
        startX: 500,
        startY: 400,
        currentX: 500 + CLICK_MAX_DISTANCE_PX,
        currentY: 400,
      }),
      false,
    );
  });

  test('isOrbitUserDrag：拖动 10px 算用户拖动', () => {
    assert.equal(
      isOrbitUserDrag({
        startX: 500,
        startY: 400,
        currentX: 510,
        currentY: 400,
        wheel: false,
        pinch: false,
      }),
      true,
    );
  });

  test('isOrbitUserDrag：滚轮缩放算用户拖动', () => {
    assert.equal(isOrbitUserDrag({ wheel: true }), true);
  });

  test('isOrbitUserDrag：双指捏合算用户拖动', () => {
    assert.equal(isOrbitUserDrag({ pinch: true }), true);
  });

  test('isOrbitUserDrag：无指针/滚轮/捏合输入（如过渡或阻尼惯性）不算用户拖动', () => {
    assert.equal(isOrbitUserDrag({}), false);
  });

  test('过渡期间带 3px 抖动的点击不取消过渡也不标记 userOrbited', () => {
    const userDragged = isOrbitUserDrag({
      startX: 600,
      startY: 450,
      currentX: 603,
      currentY: 450,
    });
    assert.deepEqual(
      resolveOrbitInteractionChange({
        userDragged,
        transitioning: true,
      }),
      { cancelTransition: false, markUserOrbited: false },
    );
  });

  test('过渡期间用户拖动 10px 取消过渡并标记 userOrbited', () => {
    const userDragged = isOrbitUserDrag({
      startX: 600,
      startY: 450,
      currentX: 610,
      currentY: 450,
    });
    assert.deepEqual(
      resolveOrbitInteractionChange({
        userDragged,
        transitioning: true,
      }),
      { cancelTransition: true, markUserOrbited: true },
    );
  });

  test('过渡期间滚轮缩放取消过渡并标记 userOrbited', () => {
    const userDragged = isOrbitUserDrag({ wheel: true });
    assert.deepEqual(
      resolveOrbitInteractionChange({
        userDragged,
        transitioning: true,
      }),
      { cancelTransition: true, markUserOrbited: true },
    );
  });

  test('非过渡状态下用户拖动 10px 仅标记 userOrbited，不要求取消过渡', () => {
    const userDragged = isOrbitUserDrag({
      startX: 600,
      startY: 450,
      currentX: 610,
      currentY: 450,
    });
    assert.deepEqual(
      resolveOrbitInteractionChange({
        userDragged,
        transitioning: false,
      }),
      { cancelTransition: false, markUserOrbited: true },
    );
  });
});
