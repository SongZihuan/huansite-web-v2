import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  behindYawForFacing,
  clampFollowPitch,
  clampFollowSegment,
  computeFollowFov,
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
  normalizeAngle,
  resetFollowCameraBehind,
  shortestAngleDelta,
  stepFollowCamera,
} from './follow-camera.ts';
import { OFFICE_SPAWN_X, OFFICE_SPAWN_Z } from './story-office-layout.ts';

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
});
