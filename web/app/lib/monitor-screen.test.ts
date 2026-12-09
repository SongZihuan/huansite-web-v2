import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  computeMonitorOverlayRect,
  computeMonitorOverlayStyle,
  computeMonitorRevealProgress,
  computeMonitorScreenGeometry,
  computeProjectsCameraPose,
  isMonitorPanelHidden,
  PROJECTS_MONITOR_FOV,
  PROJECTS_MONITOR_SPEC,
  projectMonitorScreenRect,
} from './monitor-screen.ts';

describe('项目电脑屏幕几何、取景机位与视口矩形映射', () => {
  test('屏幕世界几何的正交基为单位向量且四角宽高与规格一致', () => {
    const geom = computeMonitorScreenGeometry(PROJECTS_MONITOR_SPEC);
    const [tl, tr, br, bl] = geom.corners;
    const width = Math.hypot(tr[0] - tl[0], tr[1] - tl[1], tr[2] - tl[2]);
    const height = Math.hypot(tl[0] - bl[0], tl[1] - bl[1], tl[2] - bl[2]);
    const dotRN =
      geom.right[0] * geom.normal[0] +
      geom.right[1] * geom.normal[1] +
      geom.right[2] * geom.normal[2];
    const bottomWidth = Math.hypot(br[0] - bl[0], br[1] - bl[1], br[2] - bl[2]);

    assert.equal(
      Math.abs(width - PROJECTS_MONITOR_SPEC.screenWidth) < 1e-6,
      true,
    );
    assert.equal(Math.abs(bottomWidth - width) < 1e-6, true);
    assert.equal(
      Math.abs(height - PROJECTS_MONITOR_SPEC.screenHeight) < 1e-6,
      true,
    );
    assert.equal(Math.abs(dotRN) < 1e-6, true);
  });

  test('推近机位严格沿屏幕法线正对屏幕中心且无梯形畸变', () => {
    const geom = computeMonitorScreenGeometry(PROJECTS_MONITOR_SPEC);
    const pose = computeProjectsCameraPose(1440 / 900);
    const dx = pose.position[0] - geom.center[0];
    const dy = pose.position[1] - geom.center[1];
    const dz = pose.position[2] - geom.center[2];
    const dist = Math.hypot(dx, dy, dz);

    assert.equal(pose.fov, PROJECTS_MONITOR_FOV);
    assert.deepEqual(pose.lookAt, geom.center);
    assert.equal(Math.abs(dy) < 1e-6, true);
    assert.equal(Math.abs(dx / dist - geom.normal[0]) < 1e-6, true);
    assert.equal(Math.abs(dz / dist - geom.normal[2]) < 1e-6, true);
  });

  test('1440×900 桌面视口下屏幕完整居中且四周为边框与右上角菜单留出余量', () => {
    const pose = computeProjectsCameraPose(1440 / 900);
    const rect = projectMonitorScreenRect(pose, 1440, 900);

    assert.equal(rect.visible, true);
    assert.equal(rect.croppedX, false);
    assert.equal(rect.croppedY, false);
    assert.equal(rect.width > 1100 && rect.width < 1260, true);
    assert.equal(rect.height > 680 && rect.height < 760, true);
    assert.equal(rect.top >= 70, true);
    assert.equal(
      Math.abs(rect.left - (1440 - rect.left - rect.width)) <= 1,
      true,
    );
  });

  test('1024×768 iPad 横屏视口下完整显示显示器四周边框且菜单不遮挡屏幕', () => {
    const pose = computeProjectsCameraPose(1024 / 768);
    const rect = projectMonitorScreenRect(pose, 1024, 768);

    assert.equal(rect.visible, true);
    assert.equal(rect.croppedX, false);
    assert.equal(rect.croppedY, false);
    assert.equal(rect.width > 860 && rect.width < 940, true);
    assert.equal(rect.height > 520 && rect.height < 600, true);
    assert.equal(rect.top >= 80, true);
  });

  test('390×844 手机竖屏下推近并收紧上下留白：避开顶部菜单、贴近底部边框且光轴保持正对无畸变', () => {
    const geom = computeMonitorScreenGeometry(PROJECTS_MONITOR_SPEC);
    const pose = computeProjectsCameraPose(390 / 844);
    const rect = projectMonitorScreenRect(pose, 390, 844);
    const bottomGap = 844 - (rect.top + rect.height);
    const dx = pose.position[0] - pose.lookAt[0];
    const dy = pose.position[1] - pose.lookAt[1];
    const dz = pose.position[2] - pose.lookAt[2];
    const dist = Math.hypot(dx, dy, dz);

    assert.equal(rect.visible, true);
    assert.equal(rect.croppedX, true);
    assert.equal(rect.croppedY, false);
    assert.equal(rect.left, 0);
    assert.equal(rect.width, 390);
    assert.equal(rect.top >= 64 && rect.top <= 80, true);
    assert.equal(rect.height >= 720 && rect.height <= 765, true);
    assert.equal(bottomGap >= 16 && bottomGap <= 36, true);
    assert.equal(Math.abs(dy) < 1e-6, true);
    assert.equal(Math.abs(dx / dist - geom.normal[0]) < 1e-6, true);
    assert.equal(Math.abs(dz / dist - geom.normal[2]) < 1e-6, true);
  });

  test('375×667 小屏竖屏下屏幕顶部仍避开右上角菜单且纵向不裁切', () => {
    const pose = computeProjectsCameraPose(375 / 667);
    const rect = projectMonitorScreenRect(pose, 375, 667);

    assert.equal(rect.visible, true);
    assert.equal(rect.croppedX, true);
    assert.equal(rect.croppedY, false);
    assert.equal(rect.top >= 58, true);
    assert.equal(rect.top + rect.height < 667, true);
  });

  test('任一角点落在相机后方时矩形返回不可见', () => {
    const rect = computeMonitorOverlayRect(
      [
        { ndcX: -0.5, ndcY: 0.5, ndcZ: 0.2, inFront: true },
        { ndcX: 0.5, ndcY: 0.5, ndcZ: 1.2, inFront: false },
        { ndcX: 0.5, ndcY: -0.5, ndcZ: 0.2, inFront: true },
        { ndcX: -0.5, ndcY: -0.5, ndcZ: 0.2, inFront: true },
      ],
      1440,
      900,
    );
    assert.equal(rect.visible, false);
    assert.equal(rect.width, 0);
  });

  test('镜头远离目标时淡入进度为 0，接近时单调递增，instant 模式直接为 1', () => {
    const target = computeProjectsCameraPose(1440 / 900);
    const far = {
      position: [11.4, 8.8, 11.8] as const,
      lookAt: [0, 0.9, -0.35] as const,
      fov: 42,
    };
    const mid = {
      position: [
        target.position[0] + 0.6,
        target.position[1] + 0.2,
        target.position[2] + 0.6,
      ] as const,
      lookAt: target.lookAt,
      fov: 36,
    };
    const near = {
      position: [
        target.position[0] + 0.12,
        target.position[1],
        target.position[2] + 0.12,
      ] as const,
      lookAt: target.lookAt,
      fov: 34.5,
    };

    assert.equal(computeMonitorRevealProgress(far, target, false), 0);
    assert.equal(computeMonitorRevealProgress(far, target, true), 1);
    const pMid = computeMonitorRevealProgress(mid, target, false);
    const pNear = computeMonitorRevealProgress(near, target, false);
    assert.equal(pMid > 0 && pMid < pNear && pNear <= 1, true);
  });

  test('镜头落定后撤掉 CSS transform 保持 1:1 清晰排版，推近途中按等比缩放跟踪屏幕', () => {
    const targetRect = projectMonitorScreenRect(
      computeProjectsCameraPose(1440 / 900),
      1440,
      900,
    );
    const settledStyle = computeMonitorOverlayStyle({
      currentRect: targetRect,
      targetRect,
      revealProgress: 1,
      settled: true,
    });
    assert.equal(settledStyle.visible, true);
    assert.equal(settledStyle.opacity, 1);
    assert.equal(settledStyle.interactive, true);
    assert.equal(settledStyle.transform, 'none');

    const smallerRect = {
      ...targetRect,
      left: targetRect.left + 120,
      top: targetRect.top + 80,
      width: Math.round(targetRect.width * 0.65),
      height: Math.round(targetRect.height * 0.65),
    };
    const midStyle = computeMonitorOverlayStyle({
      currentRect: smallerRect,
      targetRect,
      revealProgress: 0.45,
      settled: false,
    });
    assert.equal(midStyle.visible, true);
    assert.equal(midStyle.width, targetRect.width);
    assert.equal(midStyle.height, targetRect.height);
    assert.equal(midStyle.opacity, 0.45);
    assert.equal(midStyle.interactive, false);
    assert.equal(midStyle.transform.includes('scale(0.65'), true);
  });
});

describe('isMonitorPanelHidden 项目电脑面板隐藏判定', () => {
  test('loading 阶段未就绪时返回 true', () => {
    assert.equal(
      isMonitorPanelHidden({
        phase: 'loading',
        monitorInteractive: false,
        closing: false,
      }),
      true,
    );
  });

  test('loading 阶段即使首帧已算出屏幕投影也保持返回 true，直到切入 live', () => {
    assert.equal(
      isMonitorPanelHidden({
        phase: 'loading',
        monitorInteractive: true,
        closing: false,
      }),
      true,
    );
  });

  test('live 阶段镜头推近尚未达到可交互态时返回 true', () => {
    assert.equal(
      isMonitorPanelHidden({
        phase: 'live',
        monitorInteractive: false,
        closing: false,
      }),
      true,
    );
  });

  test('live 阶段屏幕投影达到可交互态后立即返回 false', () => {
    assert.equal(
      isMonitorPanelHidden({
        phase: 'live',
        monitorInteractive: true,
        closing: false,
      }),
      false,
    );
  });

  test('live 阶段关闭淡出期间返回 true', () => {
    assert.equal(
      isMonitorPanelHidden({
        phase: 'live',
        monitorInteractive: true,
        closing: true,
      }),
      true,
    );
  });

  test('fallback 静态降级阶段即使无 3D 投影也返回 false', () => {
    assert.equal(
      isMonitorPanelHidden({
        phase: 'fallback',
        monitorInteractive: false,
        closing: false,
      }),
      false,
    );
  });
});
