/**
 * 依赖输入：active 布尔值与 majorCaveat 软件渲染标志。
 * 目标输出：首页全屏 3D 玩具桌面 Canvas，含自适应性能降级与实时阴影彩球池。
 * 任务边界：仅通过 React.lazy 在客户端按需加载，不依赖冻结的 ContactShadows。
 */
import {
  Canvas,
  type ThreeEvent,
  useFrame,
  useThree,
} from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { AdaptiveFrameGuard } from '#/components/scene-host/adaptive-guard.tsx';
import {
  initialPerformanceTier,
  type PerformanceTier,
  tierDpr,
} from '#/lib/scene-performance.ts';
import {
  advanceDemandClock,
  type BallBody,
  createDemandClock,
  createToyBalls,
  DEMAND_POINTER_ACTIVE_MS,
  decideDemandStep,
  resetDemandPointerClock,
  resetDemandSettleClock,
  settleBallsToDesk,
  stepToyBalls,
} from './ball-physics.ts';
import { ToyDesktopWorld } from './toy-props.tsx';

const BALL_COUNT = 34;

function syncBallMatrices(
  mesh: THREE.InstancedMesh,
  balls: readonly BallBody[],
  dummy: THREE.Object3D,
): void {
  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];
    if (!ball) continue;
    dummy.position.set(ball.x, ball.y, ball.z);
    dummy.scale.setScalar(ball.radius);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

function effectivePointer(
  pointer: { x: number; z: number; active: boolean },
  onDemand: boolean,
  elapsedMs: number,
) {
  if (onDemand && elapsedMs > DEMAND_POINTER_ACTIVE_MS) {
    return { x: pointer.x, z: pointer.z, active: false };
  }
  return pointer;
}

function finishDemandStep(
  balls: BallBody[],
  settleElapsedMs: number,
  invalidate: () => void,
): void {
  const decision = decideDemandStep(balls, settleElapsedMs);
  if (decision === 'settle') {
    settleBallsToDesk(balls);
    return;
  }
  if (decision === 'continue') {
    invalidate();
  }
}

function ToyBallpit(props: { tier: PerformanceTier; active: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const balls = useMemo(() => createToyBalls(BALL_COUNT), []);
  const pointer = useRef({ x: 0, z: 0, active: false });
  const demandClock = useRef(createDemandClock());
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const onDemand = props.tier === 'demand';
  const allowHop = props.tier === 'full';

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i];
      if (!ball) continue;
      tempColor.set(ball.color);
      mesh.setColorAt(i, tempColor);
    }
    syncBallMatrices(mesh, balls, dummy);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [balls, dummy, tempColor]);

  useEffect(() => {
    if (!onDemand) return;
    resetDemandSettleClock(demandClock.current);
    invalidate();
  }, [onDemand, invalidate]);

  useEffect(() => {
    if (onDemand && props.active) invalidate();
  }, [onDemand, props.active, invalidate]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    if (onDemand) advanceDemandClock(demandClock.current, delta);
    const activePointer = effectivePointer(
      pointer.current,
      onDemand,
      demandClock.current.pointerElapsedMs,
    );
    stepToyBalls(
      balls,
      delta,
      activePointer,
      state.clock.elapsedTime,
      allowHop,
    );
    if (onDemand) {
      finishDemandStep(
        balls,
        demandClock.current.settleElapsedMs,
        state.invalidate,
      );
    }
    syncBallMatrices(mesh, balls, dummy);
  });

  const handleMove = (event: ThreeEvent<PointerEvent>) => {
    pointer.current.x = event.point.x;
    pointer.current.z = event.point.z;
    pointer.current.active = true;
    if (onDemand) {
      resetDemandPointerClock(demandClock.current);
      invalidate();
    }
  };

  const handleOut = () => {
    pointer.current.active = false;
    if (onDemand) {
      resetDemandSettleClock(demandClock.current);
      invalidate();
    }
  };

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0.4]}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        visible={false}
      >
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial />
      </mesh>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, BALL_COUNT]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 24, 18]} />
        <meshPhysicalMaterial
          roughness={0.16}
          metalness={0.02}
          clearcoat={0.85}
          clearcoatRoughness={0.14}
        />
      </instancedMesh>
    </group>
  );
}

function heroCameraPose(
  width: number,
  px: number,
  py: number,
  onDemand: boolean,
) {
  const compact = width < 640;
  const baseY = compact ? 2.45 : 2.15;
  const baseZ = compact ? 7.55 : 6.2;
  return {
    x: onDemand ? 0 : px * 0.45,
    y: baseY + (onDemand ? 0 : py * 0.18),
    z: baseZ,
    lookX: compact ? 0.15 : 0.2,
  };
}

function CameraDrift(props: { onDemand: boolean }) {
  useFrame((state, delta) => {
    const goal = heroCameraPose(
      state.size.width,
      state.pointer.x,
      state.pointer.y,
      props.onDemand,
    );
    const cam = state.camera;
    if (props.onDemand) {
      cam.position.set(goal.x, goal.y, goal.z);
    } else {
      cam.position.x = THREE.MathUtils.damp(cam.position.x, goal.x, 3.5, delta);
      cam.position.y = THREE.MathUtils.damp(cam.position.y, goal.y, 3.5, delta);
      cam.position.z = THREE.MathUtils.damp(cam.position.z, goal.z, 3.5, delta);
    }
    cam.lookAt(goal.lookX, 0.62, -0.35);
  });
  return null;
}

export default function HeroCanvas(props: {
  active: boolean;
  majorCaveat: boolean;
}) {
  const [tier, setTier] = useState<PerformanceTier>(() =>
    initialPerformanceTier(props.majorCaveat),
  );
  const onDemand = tier === 'demand';
  const frameloop = !props.active ? 'never' : onDemand ? 'demand' : 'always';
  const shadowSize: [number, number] =
    tier === 'full' ? [1024, 1024] : [512, 512];

  return (
    <Canvas
      shadows="percentage"
      dpr={tierDpr(tier)}
      frameloop={frameloop}
      camera={{ position: [0, 2.15, 6.2], fov: 38, near: 0.1, far: 50 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#6bc4ff']} />
      <hemisphereLight args={['#eef9ff', '#e7b36b', 1.25]} />
      <directionalLight
        position={[5.5, 8.5, 5.5]}
        intensity={2.15}
        color="#fff6e0"
        castShadow
        shadow-mapSize={shadowSize}
        shadow-radius={3.5}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-6.5, 6.5, 5.5, -4.5, 0.5, 22]}
        />
      </directionalLight>
      <directionalLight
        position={[-5, 4, 3]}
        intensity={0.68}
        color="#bae6fd"
      />
      <ToyDesktopWorld />
      <ToyBallpit tier={tier} active={props.active} />
      <CameraDrift onDemand={onDemand} />
      <AdaptiveFrameGuard
        active={props.active}
        tier={tier}
        majorCaveat={props.majorCaveat}
        onTierChange={setTier}
      />
    </Canvas>
  );
}
