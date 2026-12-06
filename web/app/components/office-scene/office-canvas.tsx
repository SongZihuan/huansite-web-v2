/**
 * 依赖输入：业务列表、当前选中索引、全景开关、点击选中回调、视口 active 与 majorCaveat 标志。
 * 目标输出：带软阴影与自适应性能降级的 3D 玩具办公室 Canvas。
 * 任务边界：仅通过 React.lazy 在客户端加载，慢设备上稳定几帧后自动切到 demand 释放主线程。
 */
import { SoftShadows } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useState } from 'react';
import { AdaptiveFrameGuard } from '#/components/scene-host/adaptive-guard.tsx';
import type { Business } from '#/lib/businesses.ts';
import {
  initialPerformanceTier,
  type PerformanceTier,
  tierDpr,
  tierUseSoftShadows,
} from '#/lib/scene-performance.ts';
import { CameraRig } from './camera-rig.tsx';
import { OfficeRoom } from './office-room.tsx';
import { Workstation } from './workstation.tsx';

export default function OfficeCanvas(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  overview: boolean;
  active: boolean;
  majorCaveat: boolean;
  onSelect: (index: number) => void;
  onResetOverview?: () => void;
}) {
  const [tier, setTier] = useState<PerformanceTier>(() =>
    initialPerformanceTier(props.majorCaveat),
  );
  const selected = props.businesses[props.selectedIndex] ?? props.businesses[0];
  const onDemand = tier === 'demand';
  const frameloop = !props.active ? 'never' : onDemand ? 'demand' : 'always';
  const shadowSize: [number, number] =
    tier === 'full' ? [1024, 1024] : [512, 512];

  return (
    <Canvas
      shadows="percentage"
      dpr={tierDpr(tier)}
      frameloop={frameloop}
      camera={{ position: [0, 2.75, 5.35], fov: 38, near: 0.1, far: 50 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => props.onResetOverview?.()}
    >
      <color attach="background" args={['#b8e4ff']} />
      <fog attach="fog" args={['#b8e4ff', 14, 28]} />
      {tierUseSoftShadows(tier) ? (
        <SoftShadows size={28} focus={0.5} samples={12} />
      ) : null}
      <hemisphereLight args={['#eef9ff', '#e7b572', 1.1]} />
      <directionalLight
        position={[5.5, 8.2, 6.2]}
        intensity={2.25}
        color="#fff6e2"
        castShadow
        shadow-mapSize={shadowSize}
        shadow-radius={3}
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
        <AdaptiveFrameGuard
          active={props.active}
          tier={tier}
          majorCaveat={props.majorCaveat}
          onTierChange={setTier}
        />
      </Suspense>
      {selected ? (
        <CameraRig
          selected={selected}
          overview={props.overview}
          onDemand={onDemand}
        />
      ) : null}
    </Canvas>
  );
}
