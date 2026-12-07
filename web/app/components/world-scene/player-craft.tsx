/**
 * 依赖输入：玩家载具实时物理状态 ref 与性能档位。
 * 目标输出：发光悬浮光标载具（深钛金属机身、自发光核心、加速尾焰与 InstancedMesh 尾迹）。
 * 任务边界：每帧直接通过 ref 同步位姿，不触发 React 状态更新。
 */
import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import type { PlayerCraftState } from '#/lib/world-physics.ts';

const TRAIL_COUNT = 14;

type TrailNode = { x: number; z: number; life: number };

function syncCraftParts(
  craft: PlayerCraftState,
  elapsed: number,
  group: THREE.Group | null,
  body: THREE.Group | null,
  ring: THREE.Mesh | null,
  thruster: THREE.Mesh | null,
): void {
  if (group) {
    const hoverY = 0.52 + Math.sin(elapsed * 3.1) * 0.065;
    group.position.set(craft.x, hoverY, craft.z);
    group.rotation.y = craft.heading;
  }
  if (body) {
    body.rotation.z = craft.bank;
    body.rotation.x = craft.pitch;
  }
  if (ring) {
    ring.rotation.z = elapsed * (craft.boosting ? 3.2 : 1.3);
  }
  if (thruster) {
    const boostFactor = craft.boosting ? 1.9 : 0.75 + craft.speed * 0.08;
    const flicker = 0.92 + Math.sin(elapsed * 28) * 0.12;
    const w = craft.boosting ? 1.25 : 0.95;
    thruster.scale.set(w, boostFactor * flicker, w);
  }
}

function updateTrailInstances(
  trail: THREE.InstancedMesh,
  nodes: TrailNode[],
  craft: PlayerCraftState,
  dt: number,
  dummy: THREE.Object3D,
): void {
  const maxScale = craft.boosting ? 0.24 : 0.16;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;
    node.life = Math.max(0, node.life - dt * 2.4);
    const s = node.life > 0.01 ? node.life * maxScale : 0.0001;
    dummy.position.set(node.x, 0.48, node.z);
    dummy.scale.set(s, s * 0.35, s);
    dummy.updateMatrix();
    trail.setMatrixAt(i, dummy.matrix);
  }
  trail.instanceMatrix.needsUpdate = true;
}

export function PlayerCraft(props: {
  craftRef: MutableRefObject<PlayerCraftState>;
  tier: PerformanceTier;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const thrusterRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.InstancedMesh>(null);

  const trailHistory = useMemo<TrailNode[]>(
    () =>
      Array.from({ length: TRAIL_COUNT }, () => ({ x: 0, z: 11.5, life: 0 })),
    [],
  );
  const trailCursor = useRef(0);
  const trailAccum = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const craft = props.craftRef.current;
    syncCraftParts(
      craft,
      state.clock.elapsedTime,
      groupRef.current,
      bodyRef.current,
      ringRef.current,
      thrusterRef.current,
    );

    const trail = trailRef.current;
    if (!trail) return;
    trailAccum.current += dt;
    if (trailAccum.current >= 0.032 && craft.speed > 0.6) {
      trailAccum.current = 0;
      const slot = trailHistory[trailCursor.current % TRAIL_COUNT];
      if (slot) {
        slot.x = craft.x + Math.sin(craft.heading) * 0.88;
        slot.z = craft.z + Math.cos(craft.heading) * 0.88;
        slot.life = 1;
      }
      trailCursor.current += 1;
    }
    updateTrailInstances(trail, trailHistory, craft, dt, dummy);
  });

  return (
    <group>
      <group ref={groupRef} position={[0, 0.52, 8.5]}>
        <group ref={bodyRef}>
          {/* Main sleek titanium chevron hull (nose pointing -Z) */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            castShadow={props.tier === 'full'}
          >
            <coneGeometry args={[0.56, 1.72, 4]} />
            <meshStandardMaterial
              color="#2b3a52"
              metalness={0.86}
              roughness={0.22}
            />
          </mesh>

          {/* Left & right swept stabilizer fins */}
          <mesh position={[-0.48, -0.04, 0.34]} rotation={[0, 0.32, -0.18]}>
            <boxGeometry args={[0.46, 0.048, 0.56]} />
            <meshStandardMaterial
              color="#223047"
              metalness={0.84}
              roughness={0.26}
            />
          </mesh>
          <mesh position={[0.48, -0.04, 0.34]} rotation={[0, -0.32, 0.18]}>
            <boxGeometry args={[0.46, 0.048, 0.56]} />
            <meshStandardMaterial
              color="#223047"
              metalness={0.84}
              roughness={0.26}
            />
          </mesh>

          {/* Self-luminous cyan energy spine & canopy */}
          <mesh position={[0, 0.13, -0.04]}>
            <boxGeometry args={[0.14, 0.1, 0.96]} />
            <meshBasicMaterial color="#7dd3fc" toneMapped={false} />
          </mesh>

          {/* Glowing wingtip navigation accents */}
          <mesh position={[-0.64, -0.06, 0.42]}>
            <boxGeometry args={[0.04, 0.03, 0.24]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh position={[0.64, -0.06, 0.42]}>
            <boxGeometry args={[0.04, 0.03, 0.24]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>

          {/* Rear cockpit thruster bar for crisp dark-field silhouette */}
          <mesh position={[0, 0.05, 0.78]}>
            <boxGeometry args={[0.72, 0.045, 0.045]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>

          {/* Rear thruster flame cone */}
          <mesh
            ref={thrusterRef}
            position={[0, 0, 0.98]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <coneGeometry args={[0.16, 0.62, 10]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.78}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Grounded hover energy halo ring */}
        <mesh
          ref={ringRef}
          position={[0, -0.36, 0.08]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.56, 0.68, 28]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.42}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Soft cyan underglow illuminating the code grid beneath the craft */}
        <pointLight
          position={[0, 0.2, 0]}
          color="#38bdf8"
          intensity={3.6}
          distance={9}
          decay={1.8}
        />
      </group>

      {/* Instanced trail pips */}
      <instancedMesh
        ref={trailRef}
        args={[undefined, undefined, TRAIL_COUNT]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
