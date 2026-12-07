/**
 * 依赖输入：当前选中的业务工位坐标、overview 全景开关与 onDemand 按需渲染标志。
 * 目标输出：按视口纵横比自适应构图、在双工位全景与单工位特写之间平滑阻尼过渡的 R3F 相机控制组件。
 * 任务边界：按需渲染模式下仅在镜头未到位时调用 invalidate，到位后贴合目标并停止消耗主线程。
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Business, BusinessStation } from '#/lib/businesses.ts';

type CameraTarget = {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
};

function computeOfficeCameraTarget(
  station: BusinessStation,
  overview: boolean,
  width: number,
  height: number,
  px: number,
  py: number,
  onDemand: boolean,
): CameraTarget {
  const safeW = width > 0 ? width : 1056;
  const safeH = height > 0 ? height : 430;
  const aspect = Math.max(0.55, safeW / safeH);
  const narrow = Math.max(0, Math.min(1, (1.8 - aspect) / (1.8 - 0.95)));
  const driftX = onDemand ? 0 : px;
  const driftY = onDemand ? 0 : py;

  if (overview) {
    const fov = 38 + narrow * 10;
    const halfTanH = Math.tan(((fov * Math.PI) / 180) * 0.5) * aspect;
    // 双工位横向跨度约 x = ±2.85，留边距取半宽 3.12。
    const neededZ = -0.25 + 3.12 / halfTanH;
    const camZ = Math.max(5.05, Math.min(7.4, neededZ));
    return {
      camX: driftX * 0.24,
      camY: 2.02 + narrow * 0.24 + driftY * 0.1,
      camZ,
      lookX: 0,
      lookY: 0.96 - narrow * 0.06,
      lookZ: -0.35,
      fov,
    };
  }

  const fov = 36 + narrow * 8;
  const halfTanH = Math.tan(((fov * Math.PI) / 180) * 0.5) * aspect;
  // 单个工位半宽约 1.15，留边距取 1.34 保证主副屏与台灯完整可见。
  const neededZ = station.z - 0.1 + 1.34 / halfTanH;
  const camZ = Math.max(2.32, Math.min(3.4, neededZ));

  return {
    camX: station.x * 0.92 + driftX * 0.14,
    camY: 1.48 + narrow * 0.14 + driftY * 0.08,
    camZ,
    lookX: station.x,
    lookY: 1.04,
    lookZ: station.z - 0.18,
    fov,
  };
}

function cameraNeedsStep(
  cam: THREE.Camera,
  lookAt: THREE.Vector3,
  goal: CameraTarget,
): boolean {
  const posDelta =
    Math.abs(cam.position.x - goal.camX) +
    Math.abs(cam.position.y - goal.camY) +
    Math.abs(cam.position.z - goal.camZ);
  const lookDelta =
    Math.abs(lookAt.x - goal.lookX) +
    Math.abs(lookAt.y - goal.lookY) +
    Math.abs(lookAt.z - goal.lookZ);
  const fovDelta =
    cam instanceof THREE.PerspectiveCamera ? Math.abs(cam.fov - goal.fov) : 0;
  return posDelta + lookDelta > 0.018 || fovDelta > 0.08;
}

function setFov(cam: THREE.Camera, fov: number): void {
  if (!(cam instanceof THREE.PerspectiveCamera)) return;
  if (Math.abs(cam.fov - fov) < 0.04) return;
  cam.fov = fov;
  cam.updateProjectionMatrix();
}

function snapCamera(
  cam: THREE.Camera,
  lookAt: THREE.Vector3,
  goal: CameraTarget,
): void {
  cam.position.set(goal.camX, goal.camY, goal.camZ);
  lookAt.set(goal.lookX, goal.lookY, goal.lookZ);
  setFov(cam, goal.fov);
  cam.lookAt(lookAt);
}

function dampCamera(
  cam: THREE.Camera,
  lookAt: THREE.Vector3,
  goal: CameraTarget,
  lambda: number,
  stepDelta: number,
): void {
  cam.position.x = THREE.MathUtils.damp(
    cam.position.x,
    goal.camX,
    lambda,
    stepDelta,
  );
  cam.position.y = THREE.MathUtils.damp(
    cam.position.y,
    goal.camY,
    lambda,
    stepDelta,
  );
  cam.position.z = THREE.MathUtils.damp(
    cam.position.z,
    goal.camZ,
    lambda,
    stepDelta,
  );
  lookAt.x = THREE.MathUtils.damp(lookAt.x, goal.lookX, lambda, stepDelta);
  lookAt.y = THREE.MathUtils.damp(lookAt.y, goal.lookY, lambda, stepDelta);
  lookAt.z = THREE.MathUtils.damp(lookAt.z, goal.lookZ, lambda, stepDelta);
  if (cam instanceof THREE.PerspectiveCamera) {
    setFov(cam, THREE.MathUtils.damp(cam.fov, goal.fov, lambda, stepDelta));
  }
  cam.lookAt(lookAt);
}

export function OfficeCameraRig(props: {
  selected: Business;
  overview: boolean;
  onDemand: boolean;
  snapImmediate: boolean;
}) {
  const lookAt = useMemo(() => new THREE.Vector3(0, 0.96, -0.35), []);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

  // 初始挂载或窗口尺寸变更时确保按需模式立即刷新到正确构图。
  useEffect(() => {
    if (props.snapImmediate) {
      const goal = computeOfficeCameraTarget(
        props.selected.station,
        props.overview,
        size.width,
        size.height,
        0,
        0,
        true,
      );
      snapCamera(camera, lookAt, goal);
    }
    invalidate();
  }, [
    props.selected.station,
    props.overview,
    props.snapImmediate,
    size.width,
    size.height,
    camera,
    lookAt,
    invalidate,
  ]);

  useFrame((state, delta) => {
    const goal = computeOfficeCameraTarget(
      props.selected.station,
      props.overview,
      state.size.width,
      state.size.height,
      state.pointer.x,
      state.pointer.y,
      props.onDemand,
    );
    if (props.snapImmediate) {
      snapCamera(state.camera, lookAt, goal);
      return;
    }
    const lambda = props.onDemand ? 8.5 : 4.6;
    dampCamera(state.camera, lookAt, goal, lambda, Math.min(delta, 0.05));
    if (!props.onDemand) return;
    if (cameraNeedsStep(state.camera, lookAt, goal)) {
      state.invalidate();
    } else {
      snapCamera(state.camera, lookAt, goal);
    }
  });

  return null;
}
