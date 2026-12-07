/**
 * 依赖输入：当前靠近的地标 ID 与性能档位。
 * 目标输出：代码世界中的三座可交互建筑地标（项目 / 写作 / 对话）、远景巨型代码块天际线与边界信标。
 * 任务边界：仅负责三维地标雕塑与环境天际线渲染，路由跳转由外层 HTML 覆盖层触发。
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  type LandmarkId,
  type LandmarkSpec,
  WORLD_LANDMARKS,
  WORLD_RADIUS,
} from '#/lib/world-physics.ts';
import { text } from './text.ts';
import {
  createCodeMonolithTexture,
  createLandmarkSignTexture,
} from './world-textures.ts';

const SKYLINE_COUNT = 28;
const PERIMETER_POSTS = 36;

const MONOLITH_GLYPHS = [
  { glyph: '{ }', accent: '#38bdf8', angle: -0.78, dist: 47, h: 22 },
  { glyph: '</>', accent: '#f59e0b', angle: -0.26, dist: 50, h: 26 },
  { glyph: '=>', accent: '#34d399', angle: 0.26, dist: 50, h: 24 },
  { glyph: '[ ]', accent: '#38bdf8', angle: 0.78, dist: 47, h: 21 },
  { glyph: 'fn()', accent: '#60a5fa', angle: -1.42, dist: 46, h: 19 },
  { glyph: '0x01', accent: '#34d399', angle: 1.42, dist: 46, h: 19 },
] as const;

function seeded(n: number): number {
  const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
}

function ProjectsSculpture(props: { accent: string; active: boolean }) {
  return (
    <>
      <mesh position={[-0.45, 0.35, 0]} castShadow>
        <boxGeometry args={[0.82, 0.82, 0.82]} />
        <meshStandardMaterial
          color="#152033"
          metalness={0.86}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0.48, -0.28, 0.2]} castShadow>
        <boxGeometry args={[0.72, 0.72, 0.72]} />
        <meshStandardMaterial
          color="#192842"
          metalness={0.86}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0.1, 0.55, -0.45]}>
        <boxGeometry args={[0.52, 0.52, 0.52]} />
        <meshStandardMaterial
          color="#0f172a"
          emissive={props.accent}
          emissiveIntensity={props.active ? 1.4 : 0.65}
          roughness={0.3}
        />
      </mesh>
      <mesh rotation={[0.4, 0.6, 0.2]}>
        <boxGeometry args={[1.95, 1.95, 1.95]} />
        <meshBasicMaterial
          color={props.accent}
          wireframe
          transparent
          opacity={props.active ? 0.75 : 0.38}
        />
      </mesh>
    </>
  );
}

function WritingSculpture(props: { accent: string; active: boolean }) {
  return (
    <>
      <mesh castShadow>
        <boxGeometry args={[0.78, 2.45, 0.32]} />
        <meshStandardMaterial
          color="#1c1f29"
          metalness={0.82}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[0, 0, 0.17]}>
        <boxGeometry args={[0.1, 2.1, 0.04]} />
        <meshBasicMaterial color={props.accent} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 3, 0.2, 0]}>
        <torusGeometry args={[1.45, 0.035, 12, 48]} />
        <meshBasicMaterial
          color={props.accent}
          transparent
          opacity={props.active ? 0.92 : 0.55}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

function ChatSculpture(props: { accent: string; active: boolean }) {
  return (
    <>
      <mesh>
        <octahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial
          color="#0f2924"
          emissive={props.accent}
          emissiveIntensity={props.active ? 1.5 : 0.85}
          metalness={0.6}
          roughness={0.2}
        />
      </mesh>
      <mesh rotation={[0.6, 0.3, 0]}>
        <torusGeometry args={[1.38, 0.035, 12, 48]} />
        <meshBasicMaterial
          color={props.accent}
          transparent
          opacity={props.active ? 0.92 : 0.52}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-0.7, 0.9, 0.4]}>
        <torusGeometry args={[1.1, 0.028, 12, 48]} />
        <meshBasicMaterial
          color="#a7f3d0"
          transparent
          opacity={props.active ? 0.78 : 0.38}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

function LandmarkSculpture(props: {
  id: LandmarkId;
  accent: string;
  active: boolean;
}) {
  const rotorRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!rotorRef.current) return;
    const speed = props.active ? 1.15 : 0.42;
    rotorRef.current.rotation.y += Math.min(delta, 0.05) * speed;
    rotorRef.current.position.y =
      3.1 + Math.sin(state.clock.elapsedTime * 1.8) * 0.16;
  });

  return (
    <group ref={rotorRef} position={[0, 3.1, 0]}>
      {props.id === 'projects' ? (
        <ProjectsSculpture accent={props.accent} active={props.active} />
      ) : props.id === 'writing' ? (
        <WritingSculpture accent={props.accent} active={props.active} />
      ) : (
        <ChatSculpture accent={props.accent} active={props.active} />
      )}
    </group>
  );
}

function WorldLandmark(props: {
  spec: LandmarkSpec;
  active: boolean;
  tier: PerformanceTier;
}) {
  const copy = text.landmarks[props.spec.id];
  const signTexture = useMemo(
    () =>
      createLandmarkSignTexture(copy.title, copy.codeTag, props.spec.accent),
    [copy.title, copy.codeTag, props.spec.accent],
  );
  const ringRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    return () => signTexture.dispose();
  }, [signTexture]);

  useFrame((state) => {
    if (!ringRef.current) return;
    const pulse = props.active
      ? 1 + Math.sin(state.clock.elapsedTime * 5) * 0.04
      : 1;
    ringRef.current.scale.setScalar(pulse);
  });

  // Orient signage slightly toward spawn [0, 0, 8.5]
  const signRotY = Math.atan2(0 - props.spec.x, 8.5 - props.spec.z);

  return (
    <group position={[props.spec.x, 0, props.spec.z]}>
      {/* Dark anodized octagonal plinth */}
      <mesh
        position={[0, 0.35, 0]}
        receiveShadow
        castShadow={props.tier === 'full'}
      >
        <cylinderGeometry args={[2.1, 2.35, 0.7, 8]} />
        <meshStandardMaterial color="#111724" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Plinth glowing rim */}
      <mesh position={[0, 0.71, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.85, 2.08, 32]} />
        <meshBasicMaterial
          color={props.spec.accent}
          transparent
          opacity={props.active ? 0.95 : 0.55}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Outer approach trigger ring on the floor */}
      <mesh
        ref={ringRef}
        position={[0, 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry
          args={[props.spec.triggerRadius - 0.14, props.spec.triggerRadius, 48]}
        />
        <meshBasicMaterial
          color={props.spec.accent}
          transparent
          opacity={props.active ? 0.82 : 0.24}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Monumental vertical beacon shaft */}
      <mesh position={[0, 10.5, 0]}>
        <cylinderGeometry args={[0.12, 0.65, 20, 16, 1, true]} />
        <meshBasicMaterial
          color={props.spec.accent}
          transparent
          opacity={props.active ? 0.22 : 0.09}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Floating architectural signage panel */}
      <group position={[0, 5.85, 0]} rotation={[0, signRotY, 0]}>
        <mesh>
          <planeGeometry args={[4.4, 1.92]} />
          <meshBasicMaterial
            map={signTexture}
            transparent
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Center rotating landmark sculpture */}
      <LandmarkSculpture
        id={props.spec.id}
        accent={props.spec.accent}
        active={props.active}
      />

      {/* Local accent pool light */}
      {props.tier === 'full' ? (
        <pointLight
          position={[0, 2.8, 0]}
          color={props.spec.accent}
          intensity={props.active ? 10 : 5.5}
          distance={14}
          decay={1.8}
        />
      ) : null}
    </group>
  );
}

function HeroCodeMonolith(props: {
  glyph: string;
  accent: string;
  angle: number;
  dist: number;
  h: number;
}) {
  const texture = useMemo(
    () => createCodeMonolithTexture(props.glyph, props.accent),
    [props.glyph, props.accent],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  const x = Math.sin(props.angle) * props.dist;
  const z = -Math.cos(props.angle) * props.dist;
  const rotY = Math.atan2(-x, -z);

  return (
    <group position={[x, props.h * 0.5, z]} rotation={[0, rotY, 0]}>
      <mesh>
        <boxGeometry args={[5.4, props.h, 1.4]} />
        <meshStandardMaterial
          color="#0a101d"
          metalness={0.7}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 0, 0.72]}>
        <planeGeometry args={[5.1, props.h - 0.6]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function populateSkylineTowers(
  towers: THREE.InstancedMesh,
  dummy: THREE.Object3D,
): void {
  for (let i = 0; i < SKYLINE_COUNT; i++) {
    const angle = (i / SKYLINE_COUNT) * Math.PI * 2;
    const dist = 48 + seeded(i + 3) * 18;
    const h = 8 + seeded(i + 17) * 20;
    const w = 2.4 + seeded(i + 29) * 3.8;
    dummy.position.set(
      Math.sin(angle) * dist,
      h * 0.5,
      -Math.cos(angle) * dist,
    );
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(w, h, w * 0.65);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);
  }
  towers.instanceMatrix.needsUpdate = true;
  towers.computeBoundingSphere();
}

function populatePerimeterBeacons(
  posts: THREE.InstancedMesh,
  tips: THREE.InstancedMesh,
  dummy: THREE.Object3D,
): void {
  const r = WORLD_RADIUS + 1.1;
  for (let i = 0; i < PERIMETER_POSTS; i++) {
    const a = (i / PERIMETER_POSTS) * Math.PI * 2;
    const px = Math.sin(a) * r;
    const pz = Math.cos(a) * r;
    dummy.position.set(px, 0.75, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 1.56, pz);
    dummy.updateMatrix();
    tips.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  posts.computeBoundingSphere();
  tips.instanceMatrix.needsUpdate = true;
  tips.computeBoundingSphere();
}

function CodeSkyline() {
  const towersRef = useRef<THREE.InstancedMesh>(null);
  const postsRef = useRef<THREE.InstancedMesh>(null);
  const tipsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (towersRef.current) populateSkylineTowers(towersRef.current, dummy);
    if (postsRef.current && tipsRef.current) {
      populatePerimeterBeacons(postsRef.current, tipsRef.current, dummy);
    }
    invalidate();
  }, [dummy, invalidate]);

  return (
    <group>
      {/* Distant dark obsidian code monolith skyline */}
      <instancedMesh
        ref={towersRef}
        args={[undefined, undefined, SKYLINE_COUNT]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#0b1220"
          roughness={0.65}
          metalness={0.4}
        />
      </instancedMesh>

      {/* 6 Hero backlit code-symbol monoliths framing the horizon */}
      {MONOLITH_GLYPHS.map((m) => (
        <HeroCodeMonolith
          key={m.glyph}
          glyph={m.glyph}
          accent={m.accent}
          angle={m.angle}
          dist={m.dist}
          h={m.h}
        />
      ))}

      {/* World circular boundary posts */}
      <instancedMesh
        ref={postsRef}
        args={[undefined, undefined, PERIMETER_POSTS]}
      >
        <cylinderGeometry args={[0.06, 0.09, 1.5, 8]} />
        <meshStandardMaterial
          color="#1e293b"
          metalness={0.8}
          roughness={0.35}
        />
      </instancedMesh>
      <instancedMesh
        ref={tipsRef}
        args={[undefined, undefined, PERIMETER_POSTS]}
      >
        <boxGeometry args={[0.14, 0.14, 0.14]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </instancedMesh>

      {/* Illuminated perimeter ring on floor */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[WORLD_RADIUS - 0.12, WORLD_RADIUS + 0.08, 96]} />
        <meshBasicMaterial
          color="#0ea5e9"
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function WorldLandmarksGroup(props: {
  nearbyId: LandmarkId | null;
  tier: PerformanceTier;
}) {
  return (
    <group>
      {WORLD_LANDMARKS.map((spec) => (
        <WorldLandmark
          key={spec.id}
          spec={spec}
          active={props.nearbyId === spec.id}
          tier={props.tier}
        />
      ))}
      <CodeSkyline />
    </group>
  );
}
