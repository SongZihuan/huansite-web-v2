/**
 * 依赖输入：性能档位、显示器代码贴图控制器、悬停状态与进入世界回调。
 * 目标输出：深夜工程师书桌的程序化 3D 道具集合（暗木桌面、主副显示器、机械键盘、台灯、陶瓷杯、声卡、夜窗天际线）。
 * 任务边界：纯几何与 PBR 材质渲染，使用 InstancedMesh 控制 draw calls，不管理镜头动画。
 */
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import {
  type MutableRefObject,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  type CodeScreenController,
  createBeamFadeTexture,
  createDeskWoodTexture,
  createNightSkyTexture,
  createSideScreenTexture,
} from './screen-texture.ts';

const KEYCAP_ROWS = 4;
const KEYCAP_COLS = 13;
const KEYCAP_COUNT = KEYCAP_ROWS * KEYCAP_COLS;
const SLAT_COUNT = 14;
const TOWER_COUNT = 22;

function seeded(n: number): number {
  const v = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
}

function resolveKeycapColor(row: number, col: number): string {
  if (row === 0 && col === 0) return '#d97706';
  if (row === 2 && col === KEYCAP_COLS - 1) return '#0284c7';
  if (col === 0 || col === KEYCAP_COLS - 1) return '#222a38';
  return '#181f2b';
}

function populateKeycaps(
  mesh: THREE.InstancedMesh,
  dummy: THREE.Object3D,
  color: THREE.Color,
): void {
  for (let idx = 0; idx < KEYCAP_COUNT; idx++) {
    const r = Math.floor(idx / KEYCAP_COLS);
    const c = idx % KEYCAP_COLS;
    const isSpace = r === 3 && c >= 4 && c <= 8;
    dummy.position.set(-0.225 + c * 0.0375, 0.028, -0.05 + r * 0.035);
    dummy.scale.set(isSpace ? 1.15 : 1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    color.set(resolveKeycapColor(r, c));
    mesh.setColorAt(idx, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function MechanicalKeyboard() {
  const keysRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (keysRef.current) populateKeycaps(keysRef.current, dummy, color);
  }, [dummy, color]);

  return (
    <group position={[-0.08, 0.008, 0.28]} rotation={[0.07, 0.03, 0]}>
      {/* CNC anodized aluminum case */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.54, 0.024, 0.185]} />
        <meshStandardMaterial
          color="#161b24"
          metalness={0.78}
          roughness={0.28}
        />
      </mesh>
      {/* Subtle cyan underglow bar */}
      <mesh position={[0, 0.006, 0.093]}>
        <boxGeometry args={[0.48, 0.004, 0.004]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} />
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

function AcousticSlats() {
  const slatsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = slatsRef.current;
    if (!mesh) return;
    for (let i = 0; i < SLAT_COUNT; i++) {
      dummy.position.set(-2.35 + i * 0.105, 1.05, -1.26);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingSphere();
  }, [dummy]);

  return (
    <instancedMesh ref={slatsRef} args={[undefined, undefined, SLAT_COUNT]}>
      <boxGeometry args={[0.055, 2.7, 0.04]} />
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
): void {
  for (let i = 0; i < TOWER_COUNT; i++) {
    const x = -4.2 + i * 0.42 + (seeded(i + 1) - 0.5) * 0.18;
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

type GlowRef = MutableRefObject<number>;

// 不受光照影响的材质（屏幕、夜空、城市灯、灯罩光锥）跟着开场亮度一起渐亮。
function useGlowColor(
  materialRef: RefObject<THREE.MeshBasicMaterial | null>,
  glowRef: GlowRef,
): void {
  useFrame(() => {
    materialRef.current?.color.setScalar(glowRef.current);
  });
}

function NightCityBackdrop(props: { glowRef: GlowRef }) {
  const skyMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const beaconMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  useGlowColor(skyMaterialRef, props.glowRef);
  useGlowColor(beaconMaterialRef, props.glowRef);
  const towersRef = useRef<THREE.InstancedMesh>(null);
  const beaconsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const skyTexture = useMemo(() => createNightSkyTexture(), []);

  useEffect(() => () => skyTexture.dispose(), [skyTexture]);

  useEffect(() => {
    if (towersRef.current && beaconsRef.current) {
      populateNightSkyline(towersRef.current, beaconsRef.current, dummy, color);
    }
  }, [dummy, color]);

  return (
    <group>
      {/* Midnight sky backdrop behind studio window */}
      <mesh position={[0.1, 1.15, -9.8]}>
        <planeGeometry args={[12, 6.5]} />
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

function CoffeeMugWithSteam(props: { animate: boolean }) {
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
    <group position={[0.76, 0, 0.19]} rotation={[0, -0.42, 0]}>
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
    </group>
  );
}

function ArchitectDeskLamp(props: { glowRef: GlowRef }) {
  const discMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const coneMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const glow = props.glowRef.current;
    if (discMaterialRef.current) {
      discMaterialRef.current.opacity = Math.min(1, 0.2 + glow * 0.8);
    }
    if (coneMaterialRef.current) coneMaterialRef.current.opacity = 0.14 * glow;
  });
  const beamFade = useMemo(() => createBeamFadeTexture(), []);
  useEffect(() => () => beamFade.dispose(), [beamFade]);

  return (
    <group position={[1.1, 0, -0.36]} rotation={[0, -0.58, 0]}>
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
            color="#ffba6b"
            alphaMap={beamFade}
            transparent
            opacity={0.14}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

export function StudioProps(props: {
  tier: PerformanceTier;
  screenController: CodeScreenController;
  hovered: boolean;
  screenEmissive: number;
  glowRef: GlowRef;
  interactive: boolean;
  onHoverChange: (hovered: boolean) => void;
  onEnterPortal: () => void;
}) {
  const deskTexture = useMemo(() => createDeskWoodTexture(), []);
  const sideScreenTexture = useMemo(() => createSideScreenTexture(), []);
  const screenMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const sideScreenMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  useGlowColor(screenMaterialRef, props.glowRef);
  useGlowColor(sideScreenMaterialRef, props.glowRef);

  // 悬停主屏时改过鼠标样式，卸载时还原，避免离开首页后仍是手型。
  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
    };
  }, []);

  useEffect(() => {
    return () => {
      deskTexture.dispose();
      sideScreenTexture.dispose();
    };
  }, [deskTexture, sideScreenTexture]);

  const handleScreenOver = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive) return;
    e.stopPropagation();
    props.onHoverChange(true);
    document.body.style.cursor = 'pointer';
  };

  const handleScreenOut = () => {
    props.onHoverChange(false);
    document.body.style.cursor = '';
  };

  const handleScreenDown = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive || e.button !== 0) return;
    e.stopPropagation();
    document.body.style.cursor = '';
    props.onEnterPortal();
  };

  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
    };
  }, []);

  return (
    <group>
      {/* Smoked walnut desk surface */}
      <mesh position={[0, -0.04, 0.08]} receiveShadow>
        <boxGeometry args={[3.6, 0.08, 1.75]} />
        <meshStandardMaterial
          map={deskTexture}
          roughness={0.52}
          metalness={0.08}
        />
      </mesh>
      {/* Chamfered brushed steel desk front trim */}
      <mesh position={[0, -0.04, 0.96]}>
        <boxGeometry args={[3.6, 0.072, 0.012]} />
        <meshStandardMaterial
          color="#2b3444"
          metalness={0.85}
          roughness={0.28}
        />
      </mesh>
      {/* Matte charcoal leather desk mat */}
      <mesh position={[0.04, 0.004, 0.22]} receiveShadow>
        <boxGeometry args={[1.68, 0.008, 0.72]} />
        <meshStandardMaterial
          color="#10151e"
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>

      {/* Studio back wall left & right framing a wide dark night window */}
      <mesh position={[-2.15, 1.0, -1.32]} receiveShadow>
        <boxGeometry args={[2.1, 3.2, 0.08]} />
        <meshStandardMaterial color="#0b1019" roughness={0.88} />
      </mesh>
      <mesh position={[2.25, 1.0, -1.32]} receiveShadow>
        <boxGeometry args={[1.9, 3.2, 0.08]} />
        <meshStandardMaterial color="#0b1019" roughness={0.88} />
      </mesh>
      <mesh position={[0.1, -0.55, -1.32]}>
        <boxGeometry args={[2.6, 1.1, 0.08]} />
        <meshStandardMaterial color="#0a0f18" roughness={0.88} />
      </mesh>
      <mesh position={[0.1, 2.35, -1.32]}>
        <boxGeometry args={[2.6, 0.7, 0.08]} />
        <meshStandardMaterial color="#0a0f18" roughness={0.88} />
      </mesh>
      {/* Window steel mullions */}
      <mesh position={[0.1, 1.0, -1.29]}>
        <boxGeometry args={[0.045, 2.2, 0.06]} />
        <meshStandardMaterial color="#1b2230" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0.1, 1.25, -1.29]}>
        <boxGeometry args={[2.45, 0.04, 0.06]} />
        <meshStandardMaterial color="#1b2230" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Subtle window glass sheen */}
      <mesh position={[0.1, 1.0, -1.33]}>
        <planeGeometry args={[2.45, 2.15]} />
        <meshPhysicalMaterial
          color="#132238"
          transparent
          opacity={0.22}
          roughness={0.08}
          metalness={0.1}
        />
      </mesh>

      <AcousticSlats />
      <NightCityBackdrop glowRef={props.glowRef} />

      {/* HERO WIDESCREEN MONITOR */}
      <group position={[0, 0.56, -0.36]}>
        {/* Anodized aluminum stand base */}
        <mesh position={[0, -0.548, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.018, 0.24]} />
          <meshStandardMaterial
            color="#1c2330"
            metalness={0.86}
            roughness={0.24}
          />
        </mesh>
        {/* Stand neck */}
        <mesh position={[0, -0.28, -0.07]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[0.075, 0.54, 0.036]} />
          <meshStandardMaterial
            color="#202838"
            metalness={0.84}
            roughness={0.26}
          />
        </mesh>
        {/* Monitor outer aluminum chassis */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.34, 0.79, 0.048]} />
          <meshStandardMaterial
            color="#121722"
            metalness={0.78}
            roughness={0.26}
          />
        </mesh>
        {/* Subtle luminous frame rim when hovered */}
        <mesh position={[0, 0, 0.022]}>
          <boxGeometry args={[1.31, 0.76, 0.006]} />
          <meshStandardMaterial
            color="#0b1018"
            emissive={props.hovered ? '#38bdf8' : '#0f2744'}
            emissiveIntensity={props.hovered ? 0.9 : 0.25}
            roughness={0.35}
          />
        </mesh>
        {/* Live self-luminous code OLED panel (meshBasicMaterial avoids pointLight glare blob) */}
        <mesh
          position={[0, 0, 0.027]}
          onPointerOver={handleScreenOver}
          onPointerOut={handleScreenOut}
          onPointerDown={handleScreenDown}
        >
          <planeGeometry args={[1.26, 0.72]} />
          <meshBasicMaterial
            ref={screenMaterialRef}
            map={props.screenController.texture}
            toneMapped={false}
          />
        </mesh>
        {/* Power indicator LED */}
        <mesh position={[0.58, -0.378, 0.026]}>
          <boxGeometry args={[0.026, 0.005, 0.004]} />
          <meshBasicMaterial color={props.hovered ? '#38bdf8' : '#34d399'} />
        </mesh>
      </group>

      {/* SECONDARY VERTICAL TELEMETRY MONITOR */}
      <group position={[-1.02, 0.49, -0.18]} rotation={[0, 0.36, 0]}>
        <mesh position={[0, -0.478, -0.02]} receiveShadow>
          <boxGeometry args={[0.24, 0.016, 0.18]} />
          <meshStandardMaterial
            color="#1b222e"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, -0.24, -0.045]}>
          <boxGeometry args={[0.045, 0.46, 0.028]} />
          <meshStandardMaterial
            color="#1f2735"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.46, 0.72, 0.036]} />
          <meshStandardMaterial
            color="#111621"
            metalness={0.76}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.42, 0.67]} />
          <meshBasicMaterial
            ref={sideScreenMaterialRef}
            map={sideScreenTexture}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* MECHANICAL KEYBOARD + WIRELESS MOUSE */}
      <MechanicalKeyboard />
      <group position={[0.42, 0.018, 0.29]} rotation={[0, -0.14, 0]}>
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

      {/* DESKTOP AUDIO INTERFACE / HARDWARE DAC */}
      <group position={[0.74, 0.028, -0.25]} rotation={[0, -0.26, 0]}>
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
          <meshStandardMaterial
            color="#334155"
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
        {/* Small hardware crimson status LED */}
        <mesh position={[-0.075, 0.008, 0.072]}>
          <sphereGeometry args={[0.0045, 8, 8]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
      </group>

      {/* HARDCOVER NOTEBOOKS + PEN */}
      <group position={[-0.78, 0.012, 0.25]} rotation={[0, 0.22, 0]}>
        <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.02, 0.31]} />
          <meshStandardMaterial color="#1b2230" roughness={0.78} />
        </mesh>
        <mesh
          position={[0.015, 0.028, -0.01]}
          rotation={[0, -0.1, 0]}
          castShadow
        >
          <boxGeometry args={[0.22, 0.016, 0.29]} />
          <meshStandardMaterial color="#272d3a" roughness={0.72} />
        </mesh>
        <mesh position={[0.03, 0.042, 0.01]} rotation={[0, 0.28, Math.PI / 2]}>
          <cylinderGeometry args={[0.005, 0.005, 0.18, 10]} />
          <meshStandardMaterial
            color="#94a3b8"
            metalness={0.88}
            roughness={0.22}
          />
        </mesh>
      </group>

      <CoffeeMugWithSteam animate={props.tier !== 'demand'} />
      <ArchitectDeskLamp glowRef={props.glowRef} />
    </group>
  );
}
