/**
 * 依赖输入：业务列表、当前选中索引、全景开关、点击选中回调、视口 active、majorCaveat 与上下文丢失回调。
 * 目标输出：与首页同一暗场电影风格的 /office 深夜双工位 3D Canvas，支持自适应分档、软件渲染低分单帧与上下文丢失降级。
 * 任务边界：仅通过 React.lazy 在客户端加载，全程序化几何与贴图，不引用任何旧玩具模型或外部 glb/HDR 资源。
 */
import { Environment, Lightformer } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useState } from 'react';
import { AdaptiveFrameGuard } from '#/components/scene-host/adaptive-guard.tsx';
import { ContextLossWatcher } from '#/components/scene-host/context-loss-watcher.tsx';
import type { Business } from '#/lib/businesses.ts';
import {
  initialCanvasTier,
  type PerformanceTier,
  tierDpr,
  tierUseSoftShadows,
} from '#/lib/scene-performance.ts';
import { isLowEndDevice, readDeviceProfile } from '#/lib/scene-runtime.ts';
import { BusinessStation } from './business-station.tsx';
import { OfficeCameraRig } from './office-camera-rig.tsx';
import { OfficeRoom } from './office-room.tsx';

export default function OfficeWorldCanvas(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  overview: boolean;
  active: boolean;
  majorCaveat: boolean;
  onSelect: (index: number) => void;
  onResetOverview?: () => void;
  onContextLost?: () => void;
}) {
  const [tier, setTier] = useState<PerformanceTier>(() =>
    initialCanvasTier(props.majorCaveat, isLowEndDevice(readDeviceProfile())),
  );
  const selected = props.businesses[props.selectedIndex] ?? props.businesses[0];
  const onDemand = tier === 'demand';
  const frameloop = !props.active ? 'never' : onDemand ? 'demand' : 'always';
  const enableShadows = tierUseSoftShadows(tier);

  return (
    <Canvas
      shadows={enableShadows ? 'percentage' : false}
      dpr={tierDpr(tier, props.majorCaveat)}
      frameloop={frameloop}
      camera={{ position: [0, 2.02, 5.15], fov: 38, near: 0.1, far: 48 }}
      gl={{
        antialias: tier === 'full',
        powerPreference: 'high-performance',
      }}
      onPointerMissed={() => props.onResetOverview?.()}
    >
      <color attach="background" args={['#050811']} />
      <fog attach="fog" args={['#050811', 7.5, 22]} />

      {/* Local procedural IBL reflections on full tier (CSP-safe, zero external HDR) */}
      {tier === 'full' ? (
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={1.5}
            color="#38bdf8"
            position={[3, 4, 4]}
            scale={[8, 2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            color="#ffbe73"
            position={[-3, 3.5, 3]}
            scale={[6, 2.5, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.85}
            color="#64748b"
            position={[0, 5, -4]}
            scale={7}
          />
        </Environment>
      ) : null}

      {/* Low dark ambient midnight fill */}
      <hemisphereLight args={['#263c60', '#0e131d', 0.82]} />

      {/* Cool moonlight / city rim from behind the panoramic studio window */}
      <directionalLight
        position={[-1.8, 3.6, -4.5]}
        intensity={1.3}
        color="#60a5fa"
      />

      {/* Controlled overhead studio key light for metallic & wood readability */}
      <directionalLight
        position={[2.4, 5.2, 4.4]}
        intensity={1.08}
        color="#dbeafe"
        castShadow={enableShadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-5.5, 5.5, 4.2, -3.5, 0.5, 18]}
        />
      </directionalLight>

      {/* Warm amber fill over left workstation & cool cyan fill over right workstation */}
      <pointLight
        position={[-1.9, 2.15, 0.75]}
        color="#ffbe73"
        intensity={4.4}
        distance={7.4}
        decay={1.7}
      />
      <pointLight
        position={[1.9, 2.15, 0.75]}
        color="#7dd3fc"
        intensity={3.9}
        distance={7.4}
        decay={1.7}
      />

      <Suspense fallback={null}>
        <OfficeRoom />
        {props.businesses.map((business, idx) => (
          <BusinessStation
            key={business.id}
            business={business}
            index={idx}
            selected={idx === props.selectedIndex}
            tier={tier}
            onSelect={() => props.onSelect(idx)}
          />
        ))}
        <AdaptiveFrameGuard
          active={props.active}
          tier={tier}
          majorCaveat={props.majorCaveat}
          onTierChange={setTier}
        />
        {props.onContextLost ? (
          <ContextLossWatcher onLost={props.onContextLost} />
        ) : null}
      </Suspense>

      {selected ? (
        <OfficeCameraRig
          selected={selected}
          overview={props.overview}
          onDemand={onDemand}
          snapImmediate={props.majorCaveat}
        />
      ) : null}
    </Canvas>
  );
}
