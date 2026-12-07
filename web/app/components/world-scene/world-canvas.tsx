/**
 * 依赖输入：活跃状态、软件渲染标志、当前幕次 phase、操控输入 ref、地标状态与阶段回调。
 * 目标输出：承载三幕沉浸体验的单例 R3F Canvas（深夜工作室 + 钻屏过渡 + 可操控代码世界），内置自适应性能降级；
 *   软件渲染直接以低分辨率（dpr 0.75）按需单帧起步，低档硬件设备从 reduced 起步，上下文丢失时通知壳层换静态封面。
 * 任务边界：仅通过 React.lazy 在客户端按需加载，不直接操作页面路由。
 */
import { Environment, Lightformer } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useState } from 'react';
import { AdaptiveFrameGuard } from '#/components/scene-host/adaptive-guard.tsx';
import { ContextLossWatcher } from '#/components/scene-host/context-loss-watcher.tsx';
import {
  StudioScene,
  type StudioTelemetry,
} from '#/components/studio-scene/index.ts';
import {
  initialCanvasTier,
  type PerformanceTier,
  tierDpr,
  tierUseSoftShadows,
} from '#/lib/scene-performance.ts';
import { isLowEndDevice, readDeviceProfile } from '#/lib/scene-runtime.ts';
import type {
  DriveInput,
  LandmarkId,
  LandmarkSpec,
  WorldPhase,
} from '#/lib/world-physics.ts';
import { CodeWorld, type CraftTelemetry } from './code-world.tsx';

function DemandBridge(props: { tier: PerformanceTier; wakeSignal: number }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (props.tier === 'demand' && props.wakeSignal >= 0) invalidate();
  }, [props.tier, props.wakeSignal, invalidate]);
  return null;
}

export default function WorldCanvas(props: {
  active: boolean;
  majorCaveat: boolean;
  phase: WorldPhase;
  wakeSignal: number;
  telemetry: StudioTelemetry;
  inputRef: MutableRefObject<DriveInput>;
  telemetryRef: MutableRefObject<CraftTelemetry>;
  portalProgressRef: MutableRefObject<number>;
  nearbyId: LandmarkId | null;
  onIntroComplete: () => void;
  onEnterPortal: () => void;
  onPortalComplete: () => void;
  onNearbyChange: (landmark: LandmarkSpec | null) => void;
  onContextLost: () => void;
}) {
  const [tier, setTier] = useState<PerformanceTier>(() =>
    initialCanvasTier(props.majorCaveat, isLowEndDevice(readDeviceProfile())),
  );
  const onDemand = tier === 'demand';
  const frameloop = !props.active ? 'never' : onDemand ? 'demand' : 'always';
  const enableShadows = tierUseSoftShadows(tier);

  return (
    <Canvas
      shadows={enableShadows ? 'percentage' : false}
      dpr={tierDpr(tier, props.majorCaveat)}
      frameloop={frameloop}
      camera={{ position: [-1.85, 1.08, 2.55], fov: 42, near: 0.1, far: 120 }}
      gl={{
        antialias: tier === 'full',
        powerPreference: 'high-performance',
      }}
    >
      {/* Pure local procedural IBL reflections (no external HDR fetch, CSP-safe) */}
      {tier === 'full' ? (
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#38bdf8"
            position={[0, 4, 4]}
            scale={[10, 2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#ffbe73"
            position={[5, 3, -1]}
            scale={[4, 3, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.9}
            color="#64748b"
            position={[-4, 5, -5]}
            scale={6}
          />
        </Environment>
      ) : null}

      {props.phase === 'world' ? (
        <CodeWorld
          tier={tier}
          lightweight={props.majorCaveat}
          inputRef={props.inputRef}
          telemetryRef={props.telemetryRef}
          nearbyId={props.nearbyId}
          onNearbyChange={props.onNearbyChange}
        />
      ) : (
        <StudioScene
          phase={props.phase}
          tier={tier}
          lightweight={props.majorCaveat}
          telemetry={props.telemetry}
          onIntroComplete={props.onIntroComplete}
          onEnterPortal={props.onEnterPortal}
          onPortalComplete={props.onPortalComplete}
          portalProgressRef={props.portalProgressRef}
        />
      )}

      <ContextLossWatcher onLost={props.onContextLost} />
      <DemandBridge tier={tier} wakeSignal={props.wakeSignal} />
      <AdaptiveFrameGuard
        active={props.active}
        tier={tier}
        majorCaveat={props.majorCaveat}
        onTierChange={setTier}
      />
    </Canvas>
  );
}
