/**
 * 依赖输入：输入状态 ref、性能档位、附近地标回调与遥测位置 ref。
 * 目标输出：第四幕可自由探索的代码世界（暗色代码网格原野、载具动力学、第三人称跟拍镜头、三座地标与天际线）。
 * 任务边界：仅在 phase === 'world' 时渲染，不持有页面路由逻辑。
 */
import { useFrame, useThree } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  createInitialCraftState,
  type DriveInput,
  easeOutCubic,
  findNearbyLandmark,
  type LandmarkId,
  type LandmarkSpec,
  stepPlayerCraft,
} from '#/lib/world-physics.ts';
import { WorldLandmarksGroup } from './landmarks.tsx';
import { PlayerCraft } from './player-craft.tsx';
import { createGroundGridTexture } from './world-textures.ts';

export type CraftTelemetry = {
  x: number;
  z: number;
  heading: number;
  speed: number;
};

const SPARK_COUNT = 110;

function AmbientCodeSparks(props: { visible: boolean }) {
  const ref = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(SPARK_COUNT * 3);
    for (let i = 0; i < SPARK_COUNT; i++) {
      const a = Math.sin(i * 19.3 + 1.1) * 43758.5453;
      const b = Math.sin(i * 73.7 + 4.2) * 43758.5453;
      const c = Math.sin(i * 41.9 + 8.5) * 43758.5453;
      const angle = (a - Math.floor(a)) * Math.PI * 2;
      const radius = 4 + (b - Math.floor(b)) * 38;
      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = 0.8 + (c - Math.floor(c)) * 12;
      pos[i * 3 + 2] = Math.sin(angle) * radius;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state) => {
    if (!props.visible || !ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.015;
    ref.current.position.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.35;
  });

  if (!props.visible) return null;

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        color="#7dd3fc"
        size={0.14}
        transparent
        opacity={0.48}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function shouldContinueDemand(
  tier: PerformanceTier,
  introPull: number,
  speed: number,
  input: DriveInput,
): boolean {
  if (tier !== 'demand') return false;
  if (introPull < 1 || speed > 0.05) return true;
  return Math.abs(input.moveX) > 0.01 || Math.abs(input.moveZ) > 0.01;
}

function updateChaseCamera(
  camera: THREE.Camera,
  craft: { x: number; z: number; vx: number; vz: number; boosting: boolean },
  pull: number,
  compact: boolean,
  dt: number,
  desiredCamPos: THREE.Vector3,
  desiredLookAt: THREE.Vector3,
  smoothLookAt: THREE.Vector3,
): void {
  const baseHeight = compact ? 6.4 : 5.2;
  const baseBack = compact ? 11.8 : 9.8;
  const boostBack = craft.boosting ? 1.5 : 0;

  desiredCamPos.set(
    craft.x * 0.92 + craft.vx * 0.12,
    THREE.MathUtils.lerp(3.2, baseHeight + (craft.boosting ? 0.5 : 0), pull),
    craft.z + THREE.MathUtils.lerp(6.4, baseBack + boostBack, pull),
  );
  desiredLookAt.set(
    craft.x + craft.vx * 0.2,
    1.15,
    craft.z - 4.4 + craft.vz * 0.14,
  );

  camera.position.lerp(desiredCamPos, 1 - Math.exp(-5.4 * dt));
  smoothLookAt.lerp(desiredLookAt, 1 - Math.exp(-6.2 * dt));
  camera.lookAt(smoothLookAt);

  if (camera instanceof THREE.PerspectiveCamera) {
    const targetFov = craft.boosting ? 60 : 52;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
      camera.updateProjectionMatrix();
    }
  }
}

function resetWorldCamera(
  camera: THREE.Camera,
  smoothLookAt: THREE.Vector3,
  lightweight: boolean,
): void {
  const compact = window.innerWidth < 640;
  if (lightweight) {
    camera.position.set(0, compact ? 6.4 : 5.2, 8.5 + (compact ? 11.8 : 9.8));
    smoothLookAt.set(0, 1.15, 4.1);
  } else {
    camera.position.set(0, 3.2, 14.9);
    smoothLookAt.set(0, 1.15, 2.5);
  }
  camera.lookAt(smoothLookAt);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = lightweight ? 52 : 56;
    camera.updateProjectionMatrix();
  }
}

export function CodeWorld(props: {
  tier: PerformanceTier;
  lightweight: boolean;
  inputRef: MutableRefObject<DriveInput>;
  telemetryRef: MutableRefObject<CraftTelemetry>;
  nearbyId: LandmarkId | null;
  onNearbyChange: (landmark: LandmarkSpec | null) => void;
}) {
  const craftRef = useRef(createInitialCraftState());
  const prevNearbyIdRef = useRef<LandmarkId | null>(null);
  const introPullRef = useRef(props.lightweight ? 1 : 0);

  const groundTexture = useMemo(() => createGroundGridTexture(), []);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLookAt = useMemo(() => new THREE.Vector3(), []);
  const smoothLookAt = useMemo(() => new THREE.Vector3(0, 1.2, 4), []);

  useEffect(() => () => groundTexture.dispose(), [groundTexture]);

  useEffect(() => {
    craftRef.current = createInitialCraftState();
    introPullRef.current = props.lightweight ? 1 : 0;
    prevNearbyIdRef.current = null;
    props.onNearbyChange(null);
    resetWorldCamera(camera, smoothLookAt, props.lightweight);
    invalidate();
  }, [
    camera,
    smoothLookAt,
    invalidate,
    props.onNearbyChange,
    props.lightweight,
  ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const craft = craftRef.current;
    const input = props.inputRef.current;

    stepPlayerCraft(craft, input, dt);

    props.telemetryRef.current.x = craft.x;
    props.telemetryRef.current.z = craft.z;
    props.telemetryRef.current.heading = craft.heading;
    props.telemetryRef.current.speed = craft.speed;

    const nearby = findNearbyLandmark(craft.x, craft.z);
    const nextId = nearby?.id ?? null;
    if (nextId !== prevNearbyIdRef.current) {
      prevNearbyIdRef.current = nextId;
      props.onNearbyChange(nearby);
    }

    introPullRef.current = Math.min(1, introPullRef.current + dt * 1.15);
    updateChaseCamera(
      camera,
      craft,
      easeOutCubic(introPullRef.current),
      state.size.width < 640,
      dt,
      desiredCamPos,
      desiredLookAt,
      smoothLookAt,
    );

    if (
      shouldContinueDemand(props.tier, introPullRef.current, craft.speed, input)
    ) {
      invalidate();
    }
  });

  const castShadow = props.tier === 'full';

  return (
    <group>
      <color attach="background" args={['#04070f']} />
      <fog attach="fog" args={['#04070f', 18, 74]} />

      {/* Atmospheric night lighting */}
      <hemisphereLight args={['#3b82f6', '#050811', 0.55]} />
      <directionalLight
        position={[18, 28, 16]}
        intensity={1.35}
        color="#cbd5e1"
        castShadow={castShadow}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-28, 28, 28, -28, 2, 70]}
        />
      </directionalLight>
      <directionalLight
        position={[-16, 12, -24]}
        intensity={0.75}
        color="#38bdf8"
      />

      {/* Obsidian architectural code-grid plain */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[76, 72]} />
        <meshStandardMaterial
          map={groundTexture}
          roughness={0.58}
          metalness={0.32}
        />
      </mesh>

      {/* Subtle concentric radar rings around origin & spawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -4]}>
        <ringGeometry args={[12.8, 13.0, 64]} />
        <meshBasicMaterial
          color="#1e3a5f"
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -4]}>
        <ringGeometry args={[24.8, 25.0, 72]} />
        <meshBasicMaterial
          color="#1e3a5f"
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Three glowing guide paths from spawn to each landmark */}
      {[
        { x: -6, z: 0.75, len: 19.6, rot: 0.66, color: '#38bdf8' },
        { x: 0, z: -3.25, len: 23.5, rot: 0, color: '#f59e0b' },
        { x: 6, z: 0.75, len: 19.6, rot: -0.66, color: '#34d399' },
      ].map((lane) => (
        <mesh
          key={lane.color}
          position={[lane.x, 0.025, lane.z]}
          rotation={[-Math.PI / 2, 0, lane.rot]}
        >
          <planeGeometry args={[0.18, lane.len]} />
          <meshBasicMaterial
            color={lane.color}
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}

      <PlayerCraft craftRef={craftRef} tier={props.tier} />
      <WorldLandmarksGroup nearbyId={props.nearbyId} tier={props.tier} />
      <AmbientCodeSparks visible={props.tier !== 'demand'} />
    </group>
  );
}
