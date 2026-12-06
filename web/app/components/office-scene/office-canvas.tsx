/**
 * 依赖输入：业务列表、当前选中索引、全景开关、点击选中回调与视口 active 开关。
 * 目标输出：带软阴影（参考 pmndrs room-with-soft-shadows 灯光思路）的 3D 玩具办公室 Canvas。
 * 任务边界：仅通过 React.lazy 在客户端加载，视口滚出后通过 frameloop="never" 暂停渲染。
 */
import { SoftShadows } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import type { Business } from '#/lib/businesses.ts';
import { CameraRig } from './camera-rig.tsx';
import { OfficeRoom } from './office-room.tsx';
import { Workstation } from './workstation.tsx';

export default function OfficeCanvas(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  overview: boolean;
  active: boolean;
  onSelect: (index: number) => void;
  onResetOverview?: () => void;
}) {
  const selected = props.businesses[props.selectedIndex] ?? props.businesses[0];

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      frameloop={props.active ? 'always' : 'never'}
      camera={{ position: [0, 3.1, 5.65], fov: 38, near: 0.1, far: 50 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => props.onResetOverview?.()}
    >
      <color attach="background" args={['#b8e4ff']} />
      <fog attach="fog" args={['#b8e4ff', 14, 28]} />
      <SoftShadows size={28} focus={0.5} samples={12} />
      <hemisphereLight args={['#eef9ff', '#e7b572', 1.1]} />
      <directionalLight
        position={[5.5, 8.2, 6.2]}
        intensity={2.25}
        color="#fff6e2"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-6.5, 6.5, 5.5, -5.5, 0.5, 22]}
        />
      </directionalLight>
      <directionalLight
        position={[-5.2, 4.5, 3.5]}
        intensity={0.55}
        color="#c6ecff"
      />
      <Suspense fallback={null}>
        <OfficeRoom />
        {props.businesses.map((business, idx) => (
          <Workstation
            key={business.id}
            business={business}
            index={idx}
            selected={idx === props.selectedIndex}
            onSelect={() => props.onSelect(idx)}
          />
        ))}
      </Suspense>
      {selected ? (
        <CameraRig selected={selected} overview={props.overview} />
      ) : null}
    </Canvas>
  );
}
