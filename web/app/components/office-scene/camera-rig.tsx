/**
 * 依赖输入：当前选中的业务工位坐标与 overview 全景开关。
 * 目标输出：在全景与当前选中工位特写之间平滑阻尼过渡的 R3F 相机控制组件。
 * 任务边界：不创建新的渲染循环，在 useFrame 中复用向量避免逐帧 GC 分配。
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
): CameraTarget {
  if (overview) {
    return {
      camX: px * 0.3,
      camY: 2.75 + py * 0.12,
      camZ: 5.35,
      lookX: 0,
      lookY: 0.96,
      lookZ: -0.38,
    };
  }
  return {
    camX: station.x * 0.85 + px * 0.18,
    camY: 1.98 + py * 0.1,
    camZ: 3.18,
    lookX: station.x * 0.96,
    lookY: 1.04,
    lookZ: station.z - 0.18,
  };
}

export function CameraRig(props: { selected: Business; overview: boolean }) {
  const lookAt = useMemo(() => new THREE.Vector3(0, 0.85, -0.35), []);

  useFrame((state, delta) => {
    const goal = computeCameraTarget(
      props.selected.station,
      props.overview,
      state.pointer.x,
      state.pointer.y,
    );
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(
      cam.position.x,
      goal.camX,
      4.2,
      delta,
    );
    cam.position.y = THREE.MathUtils.damp(
      cam.position.y,
      goal.camY,
      4.2,
      delta,
    );
    cam.position.z = THREE.MathUtils.damp(
      cam.position.z,
      goal.camZ,
      4.2,
      delta,
    );

    lookAt.x = THREE.MathUtils.damp(lookAt.x, goal.lookX, 4.5, delta);
    lookAt.y = THREE.MathUtils.damp(lookAt.y, goal.lookY, 4.5, delta);
    lookAt.z = THREE.MathUtils.damp(lookAt.z, goal.lookZ, 4.5, delta);

    cam.lookAt(lookAt);
  });

  return null;
}
