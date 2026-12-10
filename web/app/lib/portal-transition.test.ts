import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  computeScreenMatchDistance,
  evaluateArrivalPullback,
  evaluatePortalPassThrough,
  MAIN_MONITOR_Z,
  MAIN_SCREEN_Z,
  PORTAL_FADE_END_DISTANCE,
  PORTAL_PASS_THROUGH_END_POS,
  resolveOfficeInitialCamera,
  resolvePortalMode,
} from './portal-transition.ts';
import {
  type CameraPose,
  OFFICE_LIVE_FEED_CAMERA,
} from './story-office-layout.ts';
import { computeStudioFraming } from './studio-framing.ts';

describe('resolvePortalMode 钻屏模式选择', () => {
  test('开启减少动态时即使非软件渲染也返回 instant', () => {
    assert.equal(
      resolvePortalMode({ lightweight: false, reducedMotion: true }),
      'instant',
    );
  });

  test('同时开启减少动态与软件渲染时优先返回 instant', () => {
    assert.equal(
      resolvePortalMode({ lightweight: true, reducedMotion: true }),
      'instant',
    );
  });

  test('软件渲染且未减少动态时返回 lightweight', () => {
    assert.equal(
      resolvePortalMode({ lightweight: true, reducedMotion: false }),
      'lightweight',
    );
  });

  test('硬件 3D 且未减少动态时返回 pass_through', () => {
    assert.equal(
      resolvePortalMode({ lightweight: false, reducedMotion: false }),
      'pass_through',
    );
  });
});

function samplePassThroughFrames(
  framing: ReturnType<typeof computeStudioFraming>,
  aspect: number,
) {
  return Array.from({ length: 100 }, (_, index) =>
    evaluatePortalPassThrough({
      rawProgress: (index + 1) / 100,
      fromPos: framing.studioPos,
      fromLook: framing.studioLook,
      fromFov: framing.studioFov,
      aspect,
    }),
  );
}

function assertMonotonicPassThrough(
  label: string,
  framing: ReturnType<typeof computeStudioFraming>,
  aspect: number,
): void {
  const frames = samplePassThroughFrames(framing, aspect);
  let prevOpacity = 0;
  let prevZ = framing.studioPos[2];
  for (const frame of frames) {
    assert.ok(frame.cameraPos[2] <= prevZ + 1e-9, `${label} z monotonic`);
    assert.ok(
      frame.officeFeedOpacity >= prevOpacity - 1e-9,
      `${label} opacity monotonic`,
    );
    if (frame.cameraPos[2] - MAIN_SCREEN_Z <= PORTAL_FADE_END_DISTANCE) {
      assert.equal(
        frame.officeFeedOpacity,
        1,
        `${label} full fade before clip`,
      );
    }
    prevZ = frame.cameraPos[2];
    prevOpacity = frame.officeFeedOpacity;
  }
  const hasMidFade = frames.some(
    (frame) => frame.officeFeedOpacity > 0.15 && frame.officeFeedOpacity < 0.85,
  );
  assert.equal(hasMidFade, true, `${label} should have cross-fade window`);
}

describe('evaluatePortalPassThrough 穿屏轨迹与交叉淡化', () => {
  const desktopFraming = computeStudioFraming(1440, 900);
  const mobileFraming = computeStudioFraming(390, 844);

  test('进度为 0 时保持起始机位，交叉淡化为 0，主屏提示完全可见', () => {
    const frame = evaluatePortalPassThrough({
      rawProgress: 0,
      fromPos: desktopFraming.studioPos,
      fromLook: desktopFraming.studioLook,
      fromFov: desktopFraming.studioFov,
      aspect: 1440 / 900,
    });
    assert.deepEqual(frame.cameraPos, desktopFraming.studioPos);
    assert.deepEqual(frame.cameraLook, desktopFraming.studioLook);
    assert.equal(frame.cameraFov, desktopFraming.studioFov);
    assert.equal(frame.officeFeedOpacity, 0);
    assert.equal(frame.liveOverlayOpacity, 1);
    assert.equal(frame.edgeGlowOpacity, 0);
    assert.equal(frame.passedScreenPlane, false);
  });

  test('进度为 1 时相机越过主屏与显示器平面，且交叉淡化到达 1', () => {
    const frame = evaluatePortalPassThrough({
      rawProgress: 1,
      fromPos: desktopFraming.studioPos,
      fromLook: desktopFraming.studioLook,
      fromFov: desktopFraming.studioFov,
      aspect: 1440 / 900,
    });
    assert.deepEqual(frame.cameraPos, PORTAL_PASS_THROUGH_END_POS);
    assert.ok(frame.cameraPos[2] < MAIN_SCREEN_Z);
    assert.ok(frame.cameraPos[2] < MAIN_MONITOR_Z);
    assert.equal(frame.passedScreenPlane, true);
    assert.equal(frame.officeFeedOpacity, 1);
    assert.equal(frame.liveOverlayOpacity, 0);
    assert.equal(frame.edgeGlowOpacity, 0);
  });

  test('推进过程中在触及近裁切安全距前交叉淡化已完成，且全程单调递增', () => {
    assertMonotonicPassThrough('desktop', desktopFraming, 1440 / 900);
    assertMonotonicPassThrough('mobile', mobileFraming, 390 / 844);
    assertMonotonicPassThrough(
      'ultrawide',
      computeStudioFraming(2560, 1080),
      2560 / 1080,
    );
  });

  test('竖屏手机进入交叉淡化前相机已对准主屏水平与垂直中心', () => {
    const matchZ = MAIN_SCREEN_Z + computeScreenMatchDistance(390 / 844);
    let alignedFrame = null;
    for (let step = 1; step <= 100; step++) {
      const frame = evaluatePortalPassThrough({
        rawProgress: step / 100,
        fromPos: mobileFraming.studioPos,
        fromLook: mobileFraming.studioLook,
        fromFov: mobileFraming.studioFov,
        aspect: 390 / 844,
      });
      if (frame.cameraPos[2] <= matchZ) {
        alignedFrame = frame;
        break;
      }
    }
    assert.ok(alignedFrame, 'should reach screen match distance');
    assert.ok(Math.abs(alignedFrame.cameraPos[0]) < 0.01);
    assert.ok(Math.abs(alignedFrame.cameraPos[1] - 0.56) < 0.01);
  });

  test('交叉淡化中段主屏在视口中的垂直投影与实时办公室 1:1 对齐，不出现缩放重影', () => {
    for (const [framing, aspect] of [
      [desktopFraming, 1440 / 900],
      [mobileFraming, 390 / 844],
    ] as const) {
      const frames = samplePassThroughFrames(framing, aspect);
      const midFade = frames.find(
        (frame) =>
          frame.officeFeedOpacity > 0.3 && frame.officeFeedOpacity < 0.7,
      );
      assert.ok(midFade, 'should sample mid cross-fade frame');
      const d = midFade.cameraPos[2] - MAIN_SCREEN_Z;
      const halfVisibleH = d * Math.tan((midFade.cameraFov * Math.PI) / 360);
      assert.ok(
        Math.abs(halfVisibleH - 0.36) < 0.015,
        `expected halfVisibleH≈0.36 for 1:1 lock, got ${halfVisibleH}`,
      );
    }
  });

  test('边缘微光仅在交叉淡化中段出现，起止时刻均为 0', () => {
    const start = evaluatePortalPassThrough({
      rawProgress: 0,
      fromPos: desktopFraming.studioPos,
      fromLook: desktopFraming.studioLook,
      fromFov: desktopFraming.studioFov,
      aspect: 1440 / 900,
    });
    const mid = evaluatePortalPassThrough({
      rawProgress: 0.8,
      fromPos: desktopFraming.studioPos,
      fromLook: desktopFraming.studioLook,
      fromFov: desktopFraming.studioFov,
      aspect: 1440 / 900,
    });
    const end = evaluatePortalPassThrough({
      rawProgress: 1,
      fromPos: desktopFraming.studioPos,
      fromLook: desktopFraming.studioLook,
      fromFov: desktopFraming.studioFov,
      aspect: 1440 / 900,
    });
    assert.equal(start.edgeGlowOpacity, 0);
    assert.ok(mid.edgeGlowOpacity > 0.5);
    assert.equal(end.edgeGlowOpacity, 0);
  });
});

describe('resolveOfficeInitialCamera 办公室起始机位选择', () => {
  const overviewPose: CameraPose = {
    position: [11.4, 8.8, 11.8],
    lookAt: [0, 0.9, -0.35],
    fov: 42,
  };

  test('硬件 3D 从穿屏进入 office 时从主屏直播机位起步并启用拉回', () => {
    const plan = resolveOfficeInitialCamera({
      entrySource: 'portal',
      stage: 'office',
      targetPose: overviewPose,
      lightweight: false,
      reducedMotion: false,
    });
    assert.deepEqual(plan.startPose, OFFICE_LIVE_FEED_CAMERA);
    assert.equal(plan.animatePullback, true);
  });

  test('直接打开 /office/floor 时直接使用目标机位，不做拉回', () => {
    const plan = resolveOfficeInitialCamera({
      entrySource: 'direct',
      stage: 'office',
      targetPose: overviewPose,
      lightweight: false,
      reducedMotion: false,
    });
    assert.deepEqual(plan.startPose, overviewPose);
    assert.equal(plan.animatePullback, false);
  });

  test('软件渲染穿屏进入时直接使用目标机位，不做拉回', () => {
    const plan = resolveOfficeInitialCamera({
      entrySource: 'portal',
      stage: 'office',
      targetPose: overviewPose,
      lightweight: true,
      reducedMotion: false,
    });
    assert.deepEqual(plan.startPose, overviewPose);
    assert.equal(plan.animatePullback, false);
  });

  test('减少动态偏好下穿屏进入时直接使用目标机位，不做拉回', () => {
    const plan = resolveOfficeInitialCamera({
      entrySource: 'portal',
      stage: 'office',
      targetPose: overviewPose,
      lightweight: false,
      reducedMotion: true,
    });
    assert.deepEqual(plan.startPose, overviewPose);
    assert.equal(plan.animatePullback, false);
  });

  test('进入 chat 或 projects 阶段时直接使用目标机位，不做拉回', () => {
    const plan = resolveOfficeInitialCamera({
      entrySource: 'portal',
      stage: 'chat',
      targetPose: overviewPose,
      lightweight: false,
      reducedMotion: false,
    });
    assert.deepEqual(plan.startPose, overviewPose);
    assert.equal(plan.animatePullback, false);
  });
});

describe('evaluateArrivalPullback 落地拉回插值', () => {
  const targetPose: CameraPose = {
    position: [11.4, 8.8, 11.8],
    lookAt: [0, 0.9, -0.35],
    fov: 42,
  };

  test('进度为 0 时严格等于主屏直播机位且未完成', () => {
    const result = evaluateArrivalPullback(
      OFFICE_LIVE_FEED_CAMERA,
      targetPose,
      0,
    );
    assert.deepEqual(result.pose, OFFICE_LIVE_FEED_CAMERA);
    assert.equal(result.done, false);
  });

  test('进度为 1 时严格等于目标机位且标记完成', () => {
    const result = evaluateArrivalPullback(
      OFFICE_LIVE_FEED_CAMERA,
      targetPose,
      1,
    );
    assert.deepEqual(result.pose, targetPose);
    assert.equal(result.done, true);
  });

  test('进度为 0.5 时已向目标机位平滑拉回超过一半（easeOutCubic）', () => {
    const result = evaluateArrivalPullback(
      OFFICE_LIVE_FEED_CAMERA,
      targetPose,
      0.5,
    );
    assert.equal(result.done, false);
    assert.ok(
      result.pose.position[2] >
        (OFFICE_LIVE_FEED_CAMERA.position[2] + targetPose.position[2]) / 2,
    );
  });
});
