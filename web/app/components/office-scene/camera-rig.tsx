/**
 * 依赖输入：当前选中的业务工位坐标、overview 全景开关与 onDemand 按需渲染标志。
 * 目标输出：在全景与当前选中工位特写之间平滑阻尼过渡的 R3F 相机控制组件。
 * 任务边界：按需渲染模式下仅在镜头未到位时调用 invalidate，到位后停止消耗主线程。
 */
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { Business, BusinessStation } from '#/lib/businesses.ts';

type CameraTarget = {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
};

function computeCameraTarget(
  station: BusinessStation,
  overview: boolean,
  px: number,
  py: number,
  onDemand: boolean,
): CameraTarget {
  const driftX = onDemand ? 0 : px;
  const driftY = onDemand ? 0 : py;
  if (overview) {
    return {
      camX: driftX * 0.3,
      camY: 2.75 + driftY * 0.12,
      camZ: 5.35,
      lookX: 0,
      lookY: 0.96,
      lookZ: -0.38,
    };
  }
  return {
    camX: station.x * 0.85 + driftX * 0.18,
    camY: 1.98 + driftY * 0.1,
    camZ: 3.18,
    lookX: station.x * 0.96,
    lookY: 1.04,
    lookZ: station.z - 0.18,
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
  return posDelta + lookDelta > 0.02;
}

export function CameraRig(props: {
  selected: Business;
  overview: boolean;
  onDemand: boolean;
}) {
  const lookAt = useMemo(() => new THREE.Vector3(0, 0.96, -0.38), []);

  useFrame((state, delta) => {
    const stepDelta = Math.min(delta, 0.05);
    const goal = computeCameraTarget(
      props.selected.station,
      props.overview,
      state.pointer.x,
      state.pointer.y,
      props.onDemand,
    );
    const cam = state.camera;
    const lambda = props.onDemand ? 8 : 4.2;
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

    cam.lookAt(lookAt);

    if (props.onDemand) {
      if (cameraNeedsStep(cam, lookAt, goal)) {
        state.invalidate();
      } else {
        cam.position.set(goal.camX, goal.camY, goal.camZ);
        lookAt.set(goal.lookX, goal.lookY, goal.lookZ);
        cam.lookAt(lookAt);
      }
    }
  });

  return null;
}
