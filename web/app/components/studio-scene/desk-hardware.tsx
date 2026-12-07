/**
 * 依赖输入：可选的位姿参数、强调色、动画开关与开场亮度 ref。
 * 目标输出：可复用的深夜工作室程序化硬件与布景组件（机械键盘、无线鼠标、声卡、带蒸汽陶瓷杯、建筑台灯、声学木格栅、夜城窗景）。
 * 任务边界：纯 Three.js 几何与材质渲染，使用 InstancedMesh 控制 draw calls，在矩阵填充后主动触发按需重绘。
 */
import { useFrame, useThree } from '@react-three/fiber';
import {
  type MutableRefObject,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three';
import {
  createBeamFadeTexture,
  createNightSkyTexture,
} from './screen-texture.ts';

export type Vec3 = readonly [number, number, number];
export type GlowRef = MutableRefObject<number>;

const KEYCAP_ROWS = 4;
const KEYCAP_COLS = 13;
const KEYCAP_COUNT = KEYCAP_ROWS * KEYCAP_COLS;
const TOWER_COUNT = 22;

function seeded(n: number): number {
  const v = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
}

// 不受光照影响的材质（屏幕、夜空、城市灯、灯罩光锥）跟着开场亮度一起渐亮。
export function useGlowColor(
  materialRef: RefObject<THREE.MeshBasicMaterial | null>,
  glowRef?: GlowRef,
): void {
  useFrame(() => {
    if (!glowRef) return;
    materialRef.current?.color.setScalar(glowRef.current);
  });
}

function resolveKeycapColor(
  row: number,
  col: number,
  accentColor: string,
): string {
  if (row === 0 && col === 0) return '#d97706';
  if (row === 2 && col === KEYCAP_COLS - 1) return accentColor;
  if (col === 0 || col === KEYCAP_COLS - 1) return '#222a38';
  return '#181f2b';
}

function populateKeycaps(
  mesh: THREE.InstancedMesh,
  dummy: THREE.Object3D,
  color: THREE.Color,
  accentColor: string,
): void {
  for (let idx = 0; idx < KEYCAP_COUNT; idx++) {
    const r = Math.floor(idx / KEYCAP_COLS);
    const c = idx % KEYCAP_COLS;
    const isSpace = r === 3 && c >= 4 && c <= 8;
    dummy.position.set(-0.225 + c * 0.0375, 0.028, -0.05 + r * 0.035);
    dummy.scale.set(isSpace ? 1.15 : 1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    color.set(resolveKeycapColor(r, c, accentColor));
    mesh.setColorAt(idx, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export function MechanicalKeyboard(props: {
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
  accentColor?: string;
}) {
  const accentColor = props.accentColor ?? '#0284c7';
  const keysRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!keysRef.current) return;
    populateKeycaps(keysRef.current, dummy, color, accentColor);
    invalidate();
  }, [dummy, color, accentColor, invalidate]);

  return (
    <group
      position={props.position ?? [-0.08, 0.008, 0.28]}
      rotation={props.rotation ?? [0.07, 0.03, 0]}
      scale={props.scale ?? 1}
    >
      {/* CNC anodized aluminum case */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.54, 0.024, 0.185]} />
        <meshStandardMaterial
          color="#161b24"
          metalness={0.78}
          roughness={0.28}
        />
      </mesh>
      {/* Subtle accent underglow bar */}
      <mesh position={[0, 0.006, 0.093]}>
        <boxGeometry args={[0.48, 0.004, 0.004]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.65} />
      </mesh>
      {/* Instanced keycaps */}
      <instancedMesh
        ref={keysRef}
        args={[undefined, undefined, KEYCAP_COUNT]}
        castShadow
      >
        <boxGeometry args={[0.028, 0.014, 0.027]} />
        <meshStandardMaterial roughness={0.55} metalness={0.12} />
      </instancedMesh>
    </group>
  );
}

export function WirelessMouse(props: {
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
}) {
  return (
    <group
      position={props.position ?? [0.42, 0.018, 0.29]}
      rotation={props.rotation ?? [0, -0.14, 0]}
      scale={props.scale ?? 1}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.068, 0.028, 0.118]} />
        <meshStandardMaterial
          color="#1b212d"
          metalness={0.45}
          roughness={0.34}
        />
      </mesh>
      <mesh position={[0, 0.013, -0.026]}>
        <boxGeometry args={[0.01, 0.008, 0.022]} />
        <meshStandardMaterial
          color="#64748b"
          metalness={0.85}
          roughness={0.22}
        />
      </mesh>
    </group>
  );
}

export function AudioDac(props: {
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
  ledColor?: string;
}) {
  return (
    <group
      position={props.position ?? [0.74, 0.028, -0.25]}
      rotation={props.rotation ?? [0, -0.26, 0]}
      scale={props.scale ?? 1}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.052, 0.14]} />
        <meshStandardMaterial
          color="#171d27"
          metalness={0.82}
          roughness={0.28}
        />
      </mesh>
      {/* Knurled volume knob */}
      <mesh position={[0.06, 0.004, 0.078]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.017, 0.017, 0.02, 18]} />
        <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Small hardware status LED */}
      <mesh position={[-0.075, 0.008, 0.072]}>
        <sphereGeometry args={[0.0045, 8, 8]} />
        <meshBasicMaterial color={props.ledColor ?? '#ef4444'} />
      </mesh>
    </group>
  );
}

export function AcousticSlats(props: {
  startX?: number;
  y?: number;
  z?: number;
  count?: number;
  spacing?: number;
  height?: number;
}) {
  const startX = props.startX ?? -2.35;
  const y = props.y ?? 1.05;
  const z = props.z ?? -1.26;
  const count = props.count ?? 14;
  const spacing = props.spacing ?? 0.105;
  const height = props.height ?? 2.7;

  const slatsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const mesh = slatsRef.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      dummy.position.set(startX + i * spacing, y, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [dummy, startX, y, z, count, spacing, invalidate]);

  return (
    <instancedMesh ref={slatsRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[0.055, height, 0.04]} />
      <meshStandardMaterial color="#1a1513" roughness={0.68} metalness={0.15} />
    </instancedMesh>
  );
}

function beaconTone(index: number): string {
  if (index % 4 === 0) return '#f59e0b';
  if (index % 3 === 0) return '#38bdf8';
  return '#93c5fd';
}

function populateNightSkyline(
  towers: THREE.InstancedMesh,
  beacons: THREE.InstancedMesh,
  dummy: THREE.Object3D,
  color: THREE.Color,
  spreadX: number,
): void {
  const half = spreadX * 0.5;
  const step = spreadX / TOWER_COUNT;
  for (let i = 0; i < TOWER_COUNT; i++) {
    const x = -half + i * step + (seeded(i + 1) - 0.5) * 0.2;
    const z = -4.6 - seeded(i + 11) * 4.5;
    const h = 1.6 + seeded(i + 23) * 3.8;
    const w = 0.28 + seeded(i + 37) * 0.34;
    dummy.position.set(x, h * 0.5 - 1.1, z);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, h - 1.08, z + w * 0.52);
    dummy.scale.set(0.035, 0.035, 0.035);
    dummy.updateMatrix();
    beacons.setMatrixAt(i, dummy.matrix);
    color.set(beaconTone(i));
    beacons.setColorAt(i, color);
  }
  towers.instanceMatrix.needsUpdate = true;
  towers.computeBoundingSphere();
  beacons.instanceMatrix.needsUpdate = true;
  beacons.computeBoundingSphere();
  if (beacons.instanceColor) beacons.instanceColor.needsUpdate = true;
}

export function NightCityBackdrop(props: {
  glowRef?: GlowRef;
  position?: Vec3;
  spreadX?: number;
  skyWidth?: number;
  skyHeight?: number;
}) {
  const spreadX = props.spreadX ?? 9.2;
  const skyWidth = props.skyWidth ?? 12;
  const skyHeight = props.skyHeight ?? 6.5;

  const skyMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const beaconMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  useGlowColor(skyMaterialRef, props.glowRef);
  useGlowColor(beaconMaterialRef, props.glowRef);

  const towersRef = useRef<THREE.InstancedMesh>(null);
  const beaconsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const skyTexture = useMemo(() => createNightSkyTexture(), []);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => () => skyTexture.dispose(), [skyTexture]);

  useEffect(() => {
    if (towersRef.current && beaconsRef.current) {
      populateNightSkyline(
        towersRef.current,
        beaconsRef.current,
        dummy,
        color,
        spreadX,
      );
      invalidate();
    }
  }, [dummy, color, spreadX, invalidate]);

  return (
    <group position={props.position ?? [0, 0, 0]}>
      {/* Midnight sky backdrop behind studio window */}
      <mesh position={[0.1, 1.15, -9.8]}>
        <planeGeometry args={[skyWidth, skyHeight]} />
        <meshBasicMaterial ref={skyMaterialRef} map={skyTexture} fog={false} />
      </mesh>
      {/* Distant dark night skyline towers */}
      <instancedMesh ref={towersRef} args={[undefined, undefined, TOWER_COUNT]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#0a1222"
          roughness={0.85}
          metalness={0.2}
        />
      </instancedMesh>
      {/* Distant warm & cool city bokeh lights */}
      <instancedMesh
        ref={beaconsRef}
        args={[undefined, undefined, TOWER_COUNT]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial ref={beaconMaterialRef} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

export function CoffeeMugWithSteam(props: {
  animate: boolean;
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
}) {
  const steam1 = useRef<THREE.Mesh>(null);
  const steam2 = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!props.animate) return;
    const t = state.clock.elapsedTime;
    if (steam1.current) {
      const p1 = (t * 0.35) % 1;
      steam1.current.position.y = 0.13 + p1 * 0.17;
      steam1.current.position.x = Math.sin(t * 1.4) * 0.015;
      steam1.current.scale.setScalar(0.55 + p1 * 0.9);
      const mat = steam1.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(p1 * Math.PI) * 0.16;
    }
    if (steam2.current) {
      const p2 = (t * 0.35 + 0.5) % 1;
      steam2.current.position.y = 0.13 + p2 * 0.17;
      steam2.current.position.x = Math.cos(t * 1.2) * 0.014;
      steam2.current.scale.setScalar(0.5 + p2 * 0.85);
      const mat = steam2.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(p2 * Math.PI) * 0.14;
    }
  });

  return (
    <group
      position={props.position ?? [0.76, 0, 0.19]}
      rotation={props.rotation ?? [0, -0.42, 0]}
      scale={props.scale ?? 1}
    >
      {/* Coaster */}
      <mesh position={[0, 0.004, 0]} receiveShadow>
        <cylinderGeometry args={[0.068, 0.07, 0.008, 24]} />
        <meshStandardMaterial color="#161920" roughness={0.85} />
      </mesh>
      {/* Matte charcoal ceramic body */}
      <mesh position={[0, 0.062, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.048, 0.044, 0.11, 24]} />
        <meshStandardMaterial
          color="#262c36"
          roughness={0.42}
          metalness={0.08}
        />
      </mesh>
      {/* Dark coffee liquid */}
      <mesh position={[0, 0.112, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.042, 20]} />
        <meshStandardMaterial
          color="#1c110a"
          roughness={0.12}
          metalness={0.15}
        />
      </mesh>
      {/* Handle */}
      <mesh position={[0.048, 0.064, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.028, 0.007, 10, 20, Math.PI]} />
        <meshStandardMaterial color="#262c36" roughness={0.42} />
      </mesh>
      {/* Subtle procedural steam */}
      {props.animate ? (
        <>
          <mesh ref={steam1} position={[0, 0.16, 0]}>
            <sphereGeometry args={[0.022, 10, 10]} />
            <meshBasicMaterial
              color="#cbd5e1"
              transparent
              opacity={0.12}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={steam2} position={[0, 0.21, 0]}>
            <sphereGeometry args={[0.02, 10, 10]} />
            <meshBasicMaterial
              color="#cbd5e1"
              transparent
              opacity={0.1}
              depthWrite={false}
            />
          </mesh>
        </>
      ) : null}
    </group>
  );
}

export function ArchitectDeskLamp(props: {
  glowRef?: GlowRef;
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
  beamColor?: string;
  beamOpacity?: number;
}) {
  const baseOpacity = props.beamOpacity ?? 0.14;
  const discMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const coneMaterialRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(() => {
    if (!props.glowRef) return;
    const glow = props.glowRef.current;
    if (discMaterialRef.current) {
      discMaterialRef.current.opacity = Math.min(1, 0.2 + glow * 0.8);
    }
    if (coneMaterialRef.current) {
      coneMaterialRef.current.opacity = baseOpacity * glow;
    }
  });

  const beamFade = useMemo(() => createBeamFadeTexture(), []);
  useEffect(() => () => beamFade.dispose(), [beamFade]);

  return (
    <group
      position={props.position ?? [1.1, 0, -0.36]}
      rotation={props.rotation ?? [0, -0.58, 0]}
      scale={props.scale ?? 1}
    >
      {/* Weighted base */}
      <mesh position={[0, 0.016, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.105, 0.115, 0.032, 24]} />
        <meshStandardMaterial
          color="#12161e"
          metalness={0.75}
          roughness={0.3}
        />
      </mesh>
      {/* Lower arm */}
      <mesh position={[0, 0.23, -0.04]} rotation={[-0.22, 0, 0]} castShadow>
        <cylinderGeometry args={[0.011, 0.013, 0.44, 12]} />
        <meshStandardMaterial
          color="#1e2430"
          metalness={0.82}
          roughness={0.25}
        />
      </mesh>
      {/* Brass pivot joint */}
      <mesh position={[0, 0.43, -0.09]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.034, 16]} />
        <meshStandardMaterial
          color="#b88946"
          metalness={0.88}
          roughness={0.26}
        />
      </mesh>
      {/* Upper arm reaching toward desk */}
      <mesh
        position={[-0.14, 0.56, 0.04]}
        rotation={[0.45, 0, 0.72]}
        castShadow
      >
        <cylinderGeometry args={[0.009, 0.011, 0.42, 12]} />
        <meshStandardMaterial
          color="#1e2430"
          metalness={0.82}
          roughness={0.25}
        />
      </mesh>
      {/* Lamp shade */}
      <group position={[-0.28, 0.65, 0.16]} rotation={[0.28, 0, 0.46]}>
        <mesh castShadow>
          <coneGeometry args={[0.115, 0.14, 24, 1, true]} />
          <meshStandardMaterial
            color="#151a24"
            metalness={0.76}
            roughness={0.28}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Warm emitter disc inside shade */}
        <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.068, 20]} />
          <meshBasicMaterial
            ref={discMaterialRef}
            color="#ffdfa8"
            transparent
            opacity={1}
          />
        </mesh>
        {/* Soft gradient-faded volumetric light cone */}
        <mesh position={[0, -0.44, 0]}>
          <coneGeometry args={[0.42, 0.82, 24, 1, true]} />
          <meshBasicMaterial
            ref={coneMaterialRef}
            color={props.beamColor ?? '#ffba6b'}
            alphaMap={beamFade}
            transparent
            opacity={baseOpacity}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
