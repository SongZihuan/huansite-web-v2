/**
 * 依赖输入：天色光照参数、工位槽位数据、GitHub 贡献数据、剖面墙体自动隐藏开关、悬停/高亮状态与交互回调。
 * 目标输出：悬浮剖面模型科技办公室的两面墙建筑外壳（带朝向相机自动淡出隐藏与矮墙基保留）、厚底板与悬浮柔影、
 *   360° 环绕夜空与低多边形远景城市群、橡木地板与地毯色块、绿植群、业务工位（含空槽位即将开张牌）、
 *   珊瑚色前台与项目电脑、咖啡吧以及 4 处轻彩蛋道具（墙面道具随墙体同步隐藏并禁用射线命中）。
 * 任务边界：纯程序化 Three.js 场景组件，不管理相机或页面路由。
 */
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import {
  type MutableRefObject,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  OFFICE_WALL_PLANES,
  shouldHideWallXYZ,
  smoothstep01,
  stepWallVisibility,
  type WallId,
  type WallPlaneSpec,
} from '#/lib/cutaway-walls.ts';
import type { Contributions } from '#/lib/github-data.ts';
import { PROJECTS_MONITOR_SPEC } from '#/lib/monitor-screen.ts';
import {
  COFFEE_POS,
  GITHUB_WALL_POS,
  MEETING_TABLE_POS,
  type OfficeDeskSlot,
  RECEPTION_POS,
  type StoryInteractTarget,
  TROPHY_SHELF_POS,
  WHITEBOARD_POS,
  WINDOW_PLANT_POS,
} from '#/lib/story-office-layout.ts';
import type { OfficeLightingSpec } from '#/lib/story-time.ts';
import {
  createBusinessDeskScreenTexture,
  createComingSoonTexture,
  createCompanySignTexture,
  createFloatingShadowTexture,
  createGithubWallTexture,
  createOakFloorTexture,
  createProjectsScreenTexture,
  createSkyPanoramaTexture,
  createWhiteboardTexture,
} from './office-textures.ts';
import { usePointerClickCheck } from './pointer-guard.tsx';
import {
  clearPointerHover,
  enterPointerHover,
  INITIAL_POINTER_HOVER_STATE,
  type PointerHoverEffect,
  type PointerHoverState,
  reconcilePointerHover,
} from './pointer-hover.ts';

const COLORS = {
  teal: '#12b5a6',
  coral: '#ff6b5a',
  sun: '#ffc233',
  cobalt: '#2f6bff',
  violet: '#7a5cff',
  white: '#f8fafc',
  graphite: '#2c3545',
  cutawayCap: '#1c2536',
  slabSide: '#2c384d',
  slabPlinth: '#182030',
  slabRim: '#6e5840',
  wallExterior: '#222d40',
  leaf1: '#1f9d55',
  leaf2: '#38b24a',
  leaf3: '#147d48',
} as const;

type DistantTower = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
  readonly h: number;
  readonly d: number;
  readonly rotY: number;
  readonly topY: number;
  readonly hasBeacon: boolean;
};

function seededTower(n: number): number {
  const v = Math.sin(n * 91.7 + 19.3) * 43758.5453;
  return v - Math.floor(v);
}

const DISTANT_CITY_TOWERS: readonly DistantTower[] = Array.from(
  { length: 34 },
  (_, i) => {
    const angle = (i / 34) * Math.PI * 2 + seededTower(i * 3 + 1) * 0.14;
    const radius = 31 + seededTower(i * 5 + 2) * 11;
    const w = 2.4 + seededTower(i * 7 + 3) * 3.4;
    const d = 2.4 + seededTower(i * 11 + 4) * 3.2;
    const baseY = -18;
    const topY = -1.2 + seededTower(i * 13 + 5) * 9.8;
    const h = topY - baseY;
    return {
      x: Math.cos(angle) * radius,
      y: baseY + h * 0.5,
      z: Math.sin(angle) * radius,
      w,
      h,
      d,
      rotY: -angle + seededTower(i * 17 + 6) * 0.4,
      topY,
      hasBeacon: seededTower(i * 19 + 7) > 0.32,
    };
  },
);

const TOWER_WINDOW_BANDS = DISTANT_CITY_TOWERS.flatMap((tower, i) => {
  const bands: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly w: number;
    readonly h: number;
    readonly d: number;
    readonly rotY: number;
  }[] = [];
  if (!tower.hasBeacon) return bands;
  const rows = 2 + (i % 3);
  for (let r = 0; r < rows; r++) {
    const y = tower.topY - 0.9 - r * 1.65;
    if (y < -8) continue;
    bands.push({
      x: tower.x,
      y,
      z: tower.z,
      w: tower.w * 1.015,
      h: 0.24,
      d: tower.d * 1.015,
      rotY: tower.rotY,
    });
  }
  return bands;
});

/** 远景 360° 低多边形城市塔楼剪影与亮窗光带（InstancedMesh 合并为 2 个 draw call）。 */
function SurroundingCityRing(props: { lighting: OfficeLightingSpec }) {
  const towersRef = useRef<THREE.InstancedMesh>(null);
  const windowsRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (towersRef.current) {
      DISTANT_CITY_TOWERS.forEach((tower, i) => {
        dummy.position.set(tower.x, tower.y, tower.z);
        dummy.rotation.set(0, tower.rotY, 0);
        dummy.scale.set(tower.w, tower.h, tower.d);
        dummy.updateMatrix();
        towersRef.current?.setMatrixAt(i, dummy.matrix);
      });
      towersRef.current.instanceMatrix.needsUpdate = true;
      towersRef.current.computeBoundingSphere();
    }
  }, []);

  const showWindows = props.lighting.windowGlow > 0.05;

  // 亮窗 InstancedMesh 只在 windowGlow 足够时挂载，挂载后要重新写入实例矩阵。
  useEffect(() => {
    if (!showWindows) return;
    const dummy = new THREE.Object3D();
    if (windowsRef.current) {
      TOWER_WINDOW_BANDS.forEach((band, i) => {
        dummy.position.set(band.x, band.y, band.z);
        dummy.rotation.set(0, band.rotY, 0);
        dummy.scale.set(band.w, band.h, band.d);
        dummy.updateMatrix();
        windowsRef.current?.setMatrixAt(i, dummy.matrix);
      });
      windowsRef.current.instanceMatrix.needsUpdate = true;
      windowsRef.current.computeBoundingSphere();
    }
  }, [showWindows]);

  return (
    <group>
      <instancedMesh
        ref={towersRef}
        args={[undefined, undefined, DISTANT_CITY_TOWERS.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={props.lighting.skylineNear} fog />
      </instancedMesh>
      {showWindows ? (
        <instancedMesh
          ref={windowsRef}
          args={[undefined, undefined, TOWER_WINDOW_BANDS.length]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color="#ffe39c"
            transparent
            opacity={Math.min(0.85, props.lighting.windowGlow * 0.72)}
            toneMapped={false}
            fog={false}
          />
        </instancedMesh>
      ) : null}
    </group>
  );
}

type HoverTargetCallback =
  | ((target: StoryInteractTarget | null) => void)
  | undefined;

function emitHoverEffectSideEffects(
  effect: PointerHoverEffect,
  latestRef: MutableRefObject<HoverTargetCallback>,
  activeRef: MutableRefObject<HoverTargetCallback>,
): void {
  if (effect.cursor !== null) {
    document.body.style.cursor = effect.cursor;
  }
  const notification = effect.hoverTargetNotification;
  if (notification === undefined) return;
  const notify =
    notification === null
      ? (latestRef.current ?? activeRef.current)
      : latestRef.current;
  activeRef.current = notification === null ? undefined : latestRef.current;
  notify?.(notification);
}

function usePointerHandlers(
  target: StoryInteractTarget | null,
  onInteract?: (target: StoryInteractTarget) => void,
  onHoverTarget?: (target: StoryInteractTarget | null) => void,
) {
  const [hovered, setHovered] = useState(false);
  const hoverStateRef = useRef<PointerHoverState>(INITIAL_POINTER_HOVER_STATE);
  const onHoverTargetRef = useRef<HoverTargetCallback>(onHoverTarget);
  onHoverTargetRef.current = onHoverTarget;
  const activeHoverNotifyRef = useRef<HoverTargetCallback>(undefined);
  const isPointerClick = usePointerClickCheck();
  const interactive = Boolean(target && onInteract);

  const applyHoverEffect = useCallback((effect: PointerHoverEffect) => {
    hoverStateRef.current = effect.state;
    if (effect.hoveredChanged) {
      setHovered(effect.state.hovered);
    }
    emitHoverEffectSideEffects(effect, onHoverTargetRef, activeHoverNotifyRef);
  }, []);

  useEffect(() => {
    applyHoverEffect(
      reconcilePointerHover(hoverStateRef.current, interactive, target),
    );
  }, [interactive, target, applyHoverEffect]);

  useEffect(
    () => () => {
      const effect = clearPointerHover(hoverStateRef.current);
      hoverStateRef.current = effect.state;
      emitHoverEffectSideEffects(
        effect,
        onHoverTargetRef,
        activeHoverNotifyRef,
      );
    },
    [],
  );

  if (!interactive || !target || !onInteract) {
    return { hovered: false, handlers: {} };
  }
  return {
    hovered,
    handlers: {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        applyHoverEffect(enterPointerHover(hoverStateRef.current, target));
      },
      onPointerOut: () => {
        applyHoverEffect(clearPointerHover(hoverStateRef.current));
      },
      onPointerUp: (e: ThreeEvent<PointerEvent>) => {
        if (!isPointerClick(e)) return;
        e.stopPropagation();
        onInteract(target);
      },
    },
  };
}

/** 3D 场景内可互动物体旁的轻量发光提示光点（支持轻微呼吸动画，减少动态时静止）。 */
export function InteractBeacon(props: {
  position: readonly [number, number, number];
  color: string;
  radius?: number;
  phase?: number;
  animate: boolean;
  opacityScaleRef?: MutableRefObject<number>;
  target?: StoryInteractTarget;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const { handlers } = usePointerHandlers(
    props.target ?? null,
    props.onInteract,
    props.onHoverTarget,
  );
  const baseR = props.radius ?? 0.068;
  const phase = props.phase ?? 0;

  useFrame((state) => {
    if (!props.animate) return;
    const wave = Math.sin(state.clock.elapsedTime * 2.4 + phase);
    if (groupRef.current) {
      groupRef.current.position.y = props.position[1] + wave * 0.032;
    }
    if (haloRef.current) {
      haloRef.current.scale.setScalar(1 + wave * 0.24);
      const mat = haloRef.current.material as THREE.MeshBasicMaterial;
      const scale = props.opacityScaleRef?.current ?? 1;
      mat.opacity = (0.22 + (wave + 1) * 0.1) * scale;
    }
  });

  return (
    <group
      ref={groupRef}
      position={[props.position[0], props.position[1], props.position[2]]}
      {...handlers}
    >
      <mesh>
        <sphereGeometry args={[baseR, 12, 10]} />
        <meshBasicMaterial color={props.color} toneMapped={false} />
      </mesh>
      <mesh ref={haloRef}>
        <sphereGeometry args={[baseR * 1.9, 12, 10]} />
        <meshBasicMaterial
          color={props.color}
          transparent
          opacity={0.28}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

type MaterialBaseline = {
  readonly opacity: number;
  readonly transparent: boolean;
  readonly depthWrite: boolean;
};

type MeshBaseline = {
  readonly origRaycast: THREE.Mesh['raycast'];
  readonly baseCastShadow: boolean;
};

type CachedMaterialEntry = {
  readonly material: THREE.Material;
  readonly baseline: MaterialBaseline;
};

type CachedMeshEntry = {
  readonly mesh: THREE.Mesh;
  readonly baseline: MeshBaseline;
};

const NOOP_RAYCAST: THREE.Mesh['raycast'] = () => {};
const MATERIAL_BASELINES = new WeakMap<THREE.Material, MaterialBaseline>();
const MESH_BASELINES = new WeakMap<THREE.Mesh, MeshBaseline>();

function getMaterialBaseline(material: THREE.Material): MaterialBaseline {
  const existing = MATERIAL_BASELINES.get(material);
  if (existing) return existing;
  const baseline: MaterialBaseline = {
    opacity: material.opacity,
    transparent: material.transparent,
    depthWrite: material.depthWrite,
  };
  MATERIAL_BASELINES.set(material, baseline);
  return baseline;
}

function getMeshBaseline(mesh: THREE.Mesh): MeshBaseline {
  const existing = MESH_BASELINES.get(mesh);
  if (existing) return existing;
  const baseline: MeshBaseline = {
    origRaycast: mesh.raycast,
    baseCastShadow: mesh.castShadow,
  };
  MESH_BASELINES.set(mesh, baseline);
  return baseline;
}

function collectCutawayEntries(root: THREE.Object3D): {
  meshes: CachedMeshEntry[];
  materials: CachedMaterialEntry[];
} {
  const meshes: CachedMeshEntry[] = [];
  const materials: CachedMaterialEntry[] = [];
  const seenMaterials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshes.push({ mesh: obj, baseline: getMeshBaseline(obj) });
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of list) {
      if (!mat || seenMaterials.has(mat)) continue;
      seenMaterials.add(mat);
      materials.push({ material: mat, baseline: getMaterialBaseline(mat) });
    }
  });

  return { meshes, materials };
}

function applyMeshCutaway(
  entry: CachedMeshEntry,
  disableRaycast: boolean,
  fullyVisible: boolean,
): void {
  entry.mesh.raycast = disableRaycast
    ? NOOP_RAYCAST
    : entry.baseline.origRaycast;
  entry.mesh.castShadow = fullyVisible ? entry.baseline.baseCastShadow : false;
}

function applyMaterialCutaway(
  entry: CachedMaterialEntry,
  eased: number,
  fullyVisible: boolean,
): void {
  const mat = entry.material;
  const base = entry.baseline;
  if (fullyVisible) {
    mat.opacity = base.opacity;
    mat.depthWrite = base.depthWrite;
    if (mat.transparent !== base.transparent) {
      mat.transparent = base.transparent;
      mat.needsUpdate = true;
    }
    return;
  }
  mat.opacity = base.opacity * eased;
  mat.depthWrite = false;
  if (!mat.transparent) {
    mat.transparent = true;
    mat.needsUpdate = true;
  }
}

function applyWallCutawayState(
  group: THREE.Group,
  meshes: readonly CachedMeshEntry[],
  materials: readonly CachedMaterialEntry[],
  visibility: number,
  hidden: boolean,
): void {
  const fullyHidden = visibility <= 0.005;
  const fullyVisible = visibility >= 0.995;
  const eased = smoothstep01(visibility);
  const disableRaycast = hidden || visibility < 0.5;

  group.visible = !fullyHidden;

  for (let i = 0; i < meshes.length; i++) {
    const entry = meshes[i];
    if (entry) applyMeshCutaway(entry, disableRaycast, fullyVisible);
  }

  if (fullyHidden) return;

  for (let i = 0; i < materials.length; i++) {
    const entry = materials[i];
    if (entry) applyMaterialCutaway(entry, eased, fullyVisible);
  }
}

type CutawayRuntimeState = {
  hidden: boolean;
  visibility: number;
  appliedVis: number;
  appliedHidden: boolean;
};

function stepCutawayWallFrame(
  group: THREE.Group,
  camPos: THREE.Vector3,
  wall: WallPlaneSpec,
  enabled: boolean,
  instant: boolean,
  onDemand: boolean,
  dt: number,
  runtime: CutawayRuntimeState,
  meshes: readonly CachedMeshEntry[],
  materials: readonly CachedMaterialEntry[],
  opacityScaleRef: MutableRefObject<number> | undefined,
  onHiddenChange: ((wallId: WallId, hidden: boolean) => void) | undefined,
  invalidate: () => void,
): void {
  const nextHidden = enabled
    ? shouldHideWallXYZ(camPos.x, camPos.y, camPos.z, wall, runtime.hidden)
    : false;

  if (nextHidden !== runtime.hidden) {
    runtime.hidden = nextHidden;
    onHiddenChange?.(wall.id, nextHidden);
  }

  const nextVis = stepWallVisibility(
    runtime.visibility,
    nextHidden,
    dt,
    instant,
  );
  runtime.visibility = nextVis;

  if (opacityScaleRef) {
    opacityScaleRef.current = smoothstep01(nextVis);
  }

  if (nextVis !== runtime.appliedVis || nextHidden !== runtime.appliedHidden) {
    applyWallCutawayState(group, meshes, materials, nextVis, nextHidden);
    runtime.appliedVis = nextVis;
    runtime.appliedHidden = nextHidden;
  }

  if (onDemand && nextVis !== (nextHidden ? 0 : 1)) {
    invalidate();
  }
}

/**
 * 剖面模型墙体自动隐藏容器：
 * 相机位于墙外侧时平滑淡出（约 250ms，减少动态时直接切换）并彻底隐藏、禁用射线命中；
 * 每帧零对象分配、零 React 重渲染。
 */
function CutawayWall(props: {
  wall: WallPlaneSpec;
  enabled: boolean;
  instant: boolean;
  onDemand: boolean;
  scanKey?: string | number | boolean;
  opacityScaleRef?: MutableRefObject<number>;
  onHiddenChange?: (wallId: WallId, hidden: boolean) => void;
  children: ReactNode;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const groupRef = useRef<THREE.Group>(null);
  const meshesRef = useRef<CachedMeshEntry[]>([]);
  const materialsRef = useRef<CachedMaterialEntry[]>([]);
  const runtimeRef = useRef<CutawayRuntimeState>({
    hidden: false,
    visibility: 1,
    appliedVis: 1,
    appliedHidden: false,
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: scanKey 标识墙内子物体集合变化（例如光点显隐）时重新采集网格与材质
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const { meshes, materials } = collectCutawayEntries(group);
    meshesRef.current = meshes;
    materialsRef.current = materials;
    const rt = runtimeRef.current;
    applyWallCutawayState(group, meshes, materials, rt.visibility, rt.hidden);
    rt.appliedVis = rt.visibility;
    rt.appliedHidden = rt.hidden;
    return () => {
      for (let i = 0; i < meshes.length; i++) {
        const entry = meshes[i];
        if (entry) entry.mesh.raycast = entry.baseline.origRaycast;
      }
    };
  }, [props.scanKey]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;
    stepCutawayWallFrame(
      group,
      state.camera.position,
      props.wall,
      props.enabled,
      props.instant,
      props.onDemand,
      Math.min(delta, 0.05),
      runtimeRef.current,
      meshesRef.current,
      materialsRef.current,
      props.opacityScaleRef,
      props.onHiddenChange,
      invalidate,
    );
  });

  return <group ref={groupRef}>{props.children}</group>;
}

/** 悬浮剖面建筑外壳：厚底板、悬浮柔影、橡木地板与地毯色块、两面墙（带自动隐藏与矮墙基）、360° 夜空城市环境与公司灯牌。 */
export function OfficeShell(props: {
  lighting: OfficeLightingSpec;
  compactSky?: boolean;
  cutawayEnabled?: boolean;
  instantCutaway?: boolean;
  onDemand?: boolean;
  cutawayScanKey?: string | number | boolean;
  leftWallOpacityRef?: MutableRefObject<number>;
  leftWallChildren?: ReactNode;
  onWallHiddenChange?: (wallId: WallId, hidden: boolean) => void;
  onFloorClick?: (x: number, z: number) => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const oakTex = useMemo(() => createOakFloorTexture(), []);
  const signTex = useMemo(
    () => createCompanySignTexture(invalidate),
    [invalidate],
  );
  const shadowTex = useMemo(() => createFloatingShadowTexture(), []);
  const skyKey = `${props.lighting.skyTop}|${props.lighting.skyMid}|${props.lighting.skyBottom}|${props.lighting.windowGlow.toFixed(1)}|${props.compactSky ? '1' : '0'}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: skyKey 精确汇总重建贴图所需的视觉字段
  const skyTex = useMemo(
    () => createSkyPanoramaTexture(props.lighting, Boolean(props.compactSky)),
    [skyKey],
  );

  useEffect(() => () => oakTex.dispose(), [oakTex]);
  useEffect(() => () => signTex.dispose(), [signTex]);
  useEffect(() => () => shadowTex.dispose(), [shadowTex]);
  useEffect(() => () => skyTex.dispose(), [skyTex]);

  const mullions = useMemo(
    () => Array.from({ length: 9 }, (_, i) => -8.4 + i * 2.1),
    [],
  );

  const isPointerClick = usePointerClickCheck();
  const handleFloorPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!props.onFloorClick || !isPointerClick(e)) return;
    props.onFloorClick(e.point.x, e.point.z);
  };

  return (
    <group>
      {/* 360° 环绕夜空与远景城市球面（不受光照与雾效影响） */}
      <mesh position={[0, 1.5, 0]} rotation={[0, Math.PI * 0.5, 0]}>
        <sphereGeometry args={[56, 32, 20]} />
        <meshBasicMaterial
          map={skyTex}
          side={THREE.BackSide}
          toneMapped={false}
          fog={false}
          depthWrite={false}
        />
      </mesh>
      <SurroundingCityRing lighting={props.lighting} />

      {/* 悬浮底板厚度（顶面严格低于橡木地板避免 Z-fighting：上沿边 + 主底板 + 内收底座） */}
      <mesh position={[0, -0.04, 0.2]}>
        <boxGeometry args={[17.38, 0.05, 11.86]} />
        <meshStandardMaterial color={COLORS.slabRim} roughness={0.58} />
      </mesh>
      <mesh position={[0, -0.28, 0.2]} receiveShadow>
        <boxGeometry args={[17.36, 0.44, 11.84]} />
        <meshStandardMaterial
          color={COLORS.slabSide}
          roughness={0.72}
          metalness={0.14}
        />
      </mesh>
      <mesh position={[0, -0.56, 0.2]}>
        <boxGeometry args={[16.68, 0.12, 11.16]} />
        <meshStandardMaterial
          color={COLORS.slabPlinth}
          roughness={0.82}
          metalness={0.18}
        />
      </mesh>
      {/* 底板下方柔和悬浮假阴影 */}
      <mesh position={[0, -1.42, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[24.5, 18.0]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.82}
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </mesh>

      {/* 温暖橡木地板 */}
      <mesh
        position={[0, 0, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerUp={handleFloorPointerUp}
      >
        <planeGeometry args={[17.24, 11.74]} />
        <meshStandardMaterial map={oakTex} roughness={0.42} metalness={0.02} />
      </mesh>

      {/* 地毯色块：钴蓝工位区、珊瑚前台区、薄荷咖啡区（错开高度避免 Z-fighting） */}
      <mesh
        position={[-3.2, 0.011, 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[3.55, 56]} />
        <meshStandardMaterial color={COLORS.cobalt} roughness={0.92} />
      </mesh>
      <mesh
        position={[3.35, 0.014, -1.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[2.5, 56]} />
        <meshStandardMaterial color={COLORS.coral} roughness={0.92} />
      </mesh>
      <mesh
        position={[6.45, 0.017, 1.9]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[1.65, 48]} />
        <meshStandardMaterial color={COLORS.teal} roughness={0.92} />
      </mesh>

      {/* 两面墙贴地矮墙基（0.20 单位高，墙体淡出隐藏后始终保留以指示墙体位置） */}
      <mesh position={[0, 0.1, -5.5]}>
        <boxGeometry args={[17.36, 0.2, 0.18]} />
        <meshStandardMaterial
          color={COLORS.graphite}
          roughness={0.38}
          metalness={0.58}
        />
      </mesh>
      <mesh position={[-8.55, 0.1, 0.2]} receiveShadow>
        <boxGeometry args={[0.24, 0.2, 11.84]} />
        <meshStandardMaterial color={COLORS.teal} roughness={0.72} />
      </mesh>
      <mesh position={[-8.685, 0.1, 0.2]}>
        <boxGeometry args={[0.03, 0.2, 11.84]} />
        <meshStandardMaterial color={COLORS.wallExterior} roughness={0.78} />
      </mesh>
      <mesh position={[-8.55, 0.1, 6.13]}>
        <boxGeometry args={[0.28, 0.2, 0.06]} />
        <meshStandardMaterial color={COLORS.cutawayCap} roughness={0.7} />
      </mesh>

      {/* 后侧全景落地窗墙上部与悬挂招牌（相机绕到窗墙外侧时自动淡出隐藏） */}
      <CutawayWall
        wall={OFFICE_WALL_PLANES.window}
        enabled={Boolean(props.cutawayEnabled)}
        instant={Boolean(props.instantCutaway)}
        onDemand={Boolean(props.onDemand)}
        onHiddenChange={props.onWallHiddenChange}
      >
        {mullions.map((x) => (
          <mesh key={x} position={[x, 2.6, -5.5]} castShadow>
            <boxGeometry args={[0.075, 4.8, 0.12]} />
            <meshStandardMaterial
              color={COLORS.graphite}
              roughness={0.38}
              metalness={0.58}
            />
          </mesh>
        ))}
        <mesh position={[0, 4.95, -5.5]}>
          <boxGeometry args={[17.36, 0.14, 0.18]} />
          <meshStandardMaterial
            color={COLORS.graphite}
            roughness={0.38}
            metalness={0.58}
          />
        </mesh>
        <mesh position={[0, 5.05, -5.5]}>
          <boxGeometry args={[17.38, 0.08, 0.22]} />
          <meshStandardMaterial color={COLORS.cutawayCap} roughness={0.7} />
        </mesh>
        {/* 落地窗右端剖面立柱 */}
        <mesh position={[8.62, 2.64, -5.5]} castShadow>
          <boxGeometry args={[0.12, 4.88, 0.2]} />
          <meshStandardMaterial color={COLORS.cutawayCap} roughness={0.62} />
        </mesh>
        {/* 轻透玻璃反光面（双面可见，支持 360° 绕看） */}
        <mesh position={[0, 2.58, -5.48]}>
          <planeGeometry args={[16.9, 4.72]} />
          <meshStandardMaterial
            color="#d7ecff"
            transparent
            opacity={0.11}
            roughness={0.08}
            metalness={0.2}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* 公司悬挂标识牌 代码小桓 */}
        <group position={[2.8, 3.35, -5.22]}>
          <mesh castShadow>
            <boxGeometry args={[3.5, 1.02, 0.07]} />
            <meshStandardMaterial
              color={COLORS.graphite}
              roughness={0.45}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[0, 0, 0.042]}>
            <planeGeometry args={[3.25, 0.88]} />
            <meshBasicMaterial map={signTex} transparent toneMapped={false} />
          </mesh>
        </group>
      </CutawayWall>

      {/* 左侧青绿主题墙上部 + 墙面附属道具（相机绕到绿墙外侧时同步淡出隐藏并禁用射线命中） */}
      <CutawayWall
        wall={OFFICE_WALL_PLANES.left}
        enabled={Boolean(props.cutawayEnabled)}
        instant={Boolean(props.instantCutaway)}
        onDemand={Boolean(props.onDemand)}
        scanKey={props.cutawayScanKey}
        opacityScaleRef={props.leftWallOpacityRef}
        onHiddenChange={props.onWallHiddenChange}
      >
        <mesh position={[-8.55, 2.6, 0.2]} receiveShadow>
          <boxGeometry args={[0.24, 4.8, 11.84]} />
          <meshStandardMaterial color={COLORS.teal} roughness={0.72} />
        </mesh>
        <mesh position={[-8.685, 2.6, 0.2]}>
          <boxGeometry args={[0.03, 4.8, 11.84]} />
          <meshStandardMaterial color={COLORS.wallExterior} roughness={0.78} />
        </mesh>
        <mesh position={[-8.55, 5.05, 0.2]}>
          <boxGeometry args={[0.28, 0.08, 11.88]} />
          <meshStandardMaterial color={COLORS.cutawayCap} roughness={0.7} />
        </mesh>
        <mesh position={[-8.55, 2.64, 6.13]}>
          <boxGeometry args={[0.28, 4.88, 0.06]} />
          <meshStandardMaterial color={COLORS.cutawayCap} roughness={0.7} />
        </mesh>
        <mesh position={[-8.41, 1.18, 0.2]}>
          <boxGeometry args={[0.04, 0.14, 11.5]} />
          <meshStandardMaterial color={COLORS.white} roughness={0.45} />
        </mesh>
        {props.leftWallChildren}
      </CutawayWall>

      {/* 居中圆桌协作区 */}
      <group position={[MEETING_TABLE_POS.x, 0, MEETING_TABLE_POS.z]}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.88, 0.88, 0.055, 36]} />
          <meshStandardMaterial color="#ffffff" roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 0.72, 18]} />
          <meshStandardMaterial
            color="#94a3b8"
            roughness={0.3}
            metalness={0.75}
          />
        </mesh>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <cylinderGeometry args={[0.38, 0.4, 0.03, 24]} />
          <meshStandardMaterial
            color="#cbd5e1"
            roughness={0.35}
            metalness={0.65}
          />
        </mesh>
      </group>
    </group>
  );
}

type PlantKind = 'fiddle' | 'monstera' | 'snake' | 'bush';

const LEAF_GREENS = [COLORS.leaf1, COLORS.leaf2, COLORS.leaf3] as const;

const FIDDLE_LEAVES = Array.from({ length: 14 }, (_, i) => {
  const a = i * 2.35;
  const y = 0.92 + (i / 14) * 1.25;
  return {
    id: `fiddle-${i}`,
    pos: [Math.cos(a) * 0.25, y, Math.sin(a) * 0.25] as const,
    rot: [Math.sin(a) * 0.75, a, 0.45] as const,
    color: LEAF_GREENS[i % 3],
  };
});

const MONSTERA_LEAVES = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2 + i * 0.4;
  const r = 0.13 + (i % 3) * 0.1;
  const y = 0.72 + (i % 4) * 0.2;
  return {
    id: `monstera-${i}`,
    pos: [Math.cos(a) * r, y, Math.sin(a) * r] as const,
    rot: [Math.sin(a) * 0.65, a, Math.cos(a) * 0.45 - 0.25] as const,
    color: LEAF_GREENS[i % 3],
  };
});

const SNAKE_LEAVES = Array.from({ length: 8 }, (_, i) => {
  const h = 0.58 + (i % 4) * 0.2;
  return {
    id: `snake-${i}`,
    h,
    pos: [
      Math.cos(i * 1.7) * 0.12,
      0.45 + h * 0.5,
      Math.sin(i * 1.7) * 0.12,
    ] as const,
    rot: [0, i, Math.sin(i) * 0.12] as const,
    color: LEAF_GREENS[i % 3],
  };
});

const BUSH_CLUSTERS = Array.from({ length: 6 }, (_, i) => ({
  id: `bush-${i}`,
  pos: [
    Math.cos(i * 1.05) * 0.2,
    0.75 + (i % 2) * 0.18,
    Math.sin(i * 1.05) * 0.2,
  ] as const,
  color: LEAF_GREENS[i % 3],
}));

function PlantFoliage(props: { kind: PlantKind }) {
  if (props.kind === 'fiddle') {
    return (
      <group>
        <mesh position={[0, 1.12, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.04, 1.45, 10]} />
          <meshStandardMaterial color="#6b4a2f" roughness={0.85} />
        </mesh>
        {FIDDLE_LEAVES.map((leaf) => (
          <mesh
            key={leaf.id}
            position={[leaf.pos[0], leaf.pos[1], leaf.pos[2]]}
            rotation={[leaf.rot[0], leaf.rot[1], leaf.rot[2]]}
            scale={[1, 0.1, 0.78]}
            castShadow
          >
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshStandardMaterial color={leaf.color} roughness={0.48} />
          </mesh>
        ))}
      </group>
    );
  }
  if (props.kind === 'monstera') {
    return (
      <group>
        {MONSTERA_LEAVES.map((leaf) => (
          <mesh
            key={leaf.id}
            position={[leaf.pos[0], leaf.pos[1], leaf.pos[2]]}
            rotation={[leaf.rot[0], leaf.rot[1], leaf.rot[2]]}
            scale={[1, 0.08, 0.72]}
            castShadow
          >
            <sphereGeometry args={[0.28, 12, 8]} />
            <meshStandardMaterial color={leaf.color} roughness={0.5} />
          </mesh>
        ))}
      </group>
    );
  }
  if (props.kind === 'snake') {
    return (
      <group>
        {SNAKE_LEAVES.map((leaf) => (
          <mesh
            key={leaf.id}
            position={[leaf.pos[0], leaf.pos[1], leaf.pos[2]]}
            rotation={[leaf.rot[0], leaf.rot[1], leaf.rot[2]]}
            castShadow
          >
            <boxGeometry args={[0.095, leaf.h, 0.028]} />
            <meshStandardMaterial color={leaf.color} roughness={0.52} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group>
      {BUSH_CLUSTERS.map((node) => (
        <mesh
          key={node.id}
          position={[node.pos[0], node.pos[1], node.pos[2]]}
          castShadow
        >
          <icosahedronGeometry args={[0.27, 1]} />
          <meshStandardMaterial color={node.color} roughness={0.62} />
        </mesh>
      ))}
    </group>
  );
}

export function OfficePlant(props: {
  kind: PlantKind;
  x: number;
  z: number;
  scale?: number;
  potColor?: string;
  interactTarget?: StoryInteractTarget;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const { hovered, handlers } = usePointerHandlers(
    props.interactTarget ?? null,
    props.onInteract,
    props.onHoverTarget,
  );
  return (
    <group
      position={[props.x, 0, props.z]}
      scale={props.scale ?? 1}
      {...handlers}
    >
      <mesh position={[0, 0.23, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.27, 0.19, 0.46, 20]} />
        <meshStandardMaterial
          color={props.potColor ?? COLORS.white}
          emissive={hovered ? '#38bdf8' : '#000000'}
          emissiveIntensity={hovered ? 0.22 : 0}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.02, 16]} />
        <meshStandardMaterial color="#3b2a1e" roughness={1} />
      </mesh>
      <PlantFoliage kind={props.kind} />
    </group>
  );
}

function SwivelChair(props: {
  x: number;
  z: number;
  rotationY: number;
  color: string;
}) {
  return (
    <group position={[props.x, 0, props.z]} rotation={[0, props.rotationY, 0]}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.56, 0.085, 0.54]} />
        <meshStandardMaterial color={props.color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.86, -0.26]} castShadow>
        <boxGeometry args={[0.54, 0.6, 0.08]} />
        <meshStandardMaterial color={props.color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.26, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.42, 12]} />
        <meshStandardMaterial
          color="#475569"
          roughness={0.3}
          metalness={0.75}
        />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = i * 1.2566;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16]}
            rotation={[0, -a, 0]}
            castShadow
          >
            <boxGeometry args={[0.32, 0.038, 0.045]} />
            <meshStandardMaterial
              color="#475569"
              roughness={0.3}
              metalness={0.75}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/** 单张业务工位（已入驻显示业务显示器与办公椅；空槽位放「即将开张」桌牌）。 */
export function BusinessDeskUnit(props: {
  slot: OfficeDeskSlot;
  focused: boolean;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const target: StoryInteractTarget | null = props.slot.business
    ? `business:${props.slot.business.id}`
    : null;
  const { hovered, handlers } = usePointerHandlers(
    target,
    props.onInteract,
    props.onHoverTarget,
  );
  const screenTex = useMemo(
    () =>
      props.slot.business
        ? createBusinessDeskScreenTexture(props.slot.business, props.slot.color)
        : null,
    [props.slot.business, props.slot.color],
  );
  const comingSoonTex = useMemo(
    () =>
      props.slot.business ? null : createComingSoonTexture(props.slot.color),
    [props.slot.business, props.slot.color],
  );

  useEffect(() => () => screenTex?.dispose(), [screenTex]);
  useEffect(() => () => comingSoonTex?.dispose(), [comingSoonTex]);

  const highlight = hovered || props.focused;

  return (
    <group>
      <group
        position={[props.slot.x, 0, props.slot.z]}
        rotation={[0, props.slot.rotationY, 0]}
        {...handlers}
      >
        {/* 白色极简桌面 */}
        <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.92, 0.06, 0.92]} />
          <meshStandardMaterial color="#ffffff" roughness={0.34} />
        </mesh>
        {/* 两侧金属桌腿 */}
        <mesh position={[-0.86, 0.37, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.06, 0.74, 0.82]} />
          <meshStandardMaterial
            color="#d1d8e3"
            roughness={0.38}
            metalness={0.42}
          />
        </mesh>
        <mesh position={[0.86, 0.37, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.06, 0.74, 0.82]} />
          <meshStandardMaterial
            color="#d1d8e3"
            roughness={0.38}
            metalness={0.42}
          />
        </mesh>
        {/* 业务色带边条（悬停或聚焦时微微发亮） */}
        <mesh position={[0, 0.725, 0.46]}>
          <boxGeometry args={[1.94, 0.052, 0.022]} />
          <meshStandardMaterial
            color={props.slot.color}
            emissive={props.slot.color}
            emissiveIntensity={highlight ? 0.65 : 0.08}
            roughness={0.4}
          />
        </mesh>

        {props.slot.business && screenTex ? (
          <>
            {/* 显示器与支架 */}
            <mesh position={[0, 1.07, -0.26]} castShadow>
              <boxGeometry args={[0.74, 0.46, 0.04]} />
              <meshStandardMaterial
                color="#1c2331"
                roughness={0.32}
                metalness={0.55}
              />
            </mesh>
            <mesh position={[0, 1.07, -0.236]}>
              <planeGeometry args={[0.69, 0.42]} />
              <meshBasicMaterial map={screenTex} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.84, -0.28]}>
              <boxGeometry args={[0.06, 0.14, 0.06]} />
              <meshStandardMaterial
                color="#9aa3b2"
                roughness={0.3}
                metalness={0.75}
              />
            </mesh>
            {/* 键盘、鼠标与马克杯 */}
            <mesh position={[0, 0.805, 0.08]} castShadow>
              <boxGeometry args={[0.48, 0.02, 0.16]} />
              <meshStandardMaterial color="#2b3344" roughness={0.5} />
            </mesh>
            <mesh position={[0.38, 0.805, 0.1]} castShadow>
              <boxGeometry args={[0.08, 0.028, 0.11]} />
              <meshStandardMaterial color="#2b3344" roughness={0.5} />
            </mesh>
            <mesh position={[-0.64, 0.84, 0.16]} castShadow>
              <cylinderGeometry args={[0.048, 0.044, 0.1, 14]} />
              <meshStandardMaterial color={props.slot.color} roughness={0.38} />
            </mesh>
          </>
        ) : comingSoonTex ? (
          /* 空槽位：立式「即将开张」桌牌 */
          <group position={[0, 0.93, -0.02]} rotation={[-0.14, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.62, 0.36, 0.036]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0, 0.02]}>
              <planeGeometry args={[0.58, 0.33]} />
              <meshBasicMaterial map={comingSoonTex} toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.18, 0]} rotation={[0.14, 0, 0]}>
              <boxGeometry args={[0.34, 0.025, 0.14]} />
              <meshStandardMaterial color={props.slot.color} roughness={0.4} />
            </mesh>
          </group>
        ) : null}
      </group>

      {props.slot.business ? (
        <SwivelChair
          x={props.slot.seatX + Math.sin(props.slot.rotationY) * 0.05}
          z={props.slot.seatZ + Math.cos(props.slot.rotationY) * 0.05}
          rotationY={props.slot.rotationY + Math.PI}
          color={props.slot.color}
        />
      ) : null}
    </group>
  );
}

/** 珊瑚色弧形前台 + 前台旁项目电脑。 */
export function ReceptionArea(props: {
  projectsScreenActive?: boolean;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const frontHandlers = usePointerHandlers(
    'frontdesk',
    props.onInteract,
    props.onHoverTarget,
  );
  const compHandlers = usePointerHandlers(
    props.projectsScreenActive ? null : 'computer',
    props.onInteract,
    props.onHoverTarget,
  );
  const projectsTex = useMemo(() => createProjectsScreenTexture(), []);

  const counterGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const w = 3.4;
    const d = 1.05;
    const r = 0.38;
    shape.moveTo(-w / 2 + r, -d / 2);
    shape.lineTo(w / 2 - r, -d / 2);
    shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    shape.lineTo(w / 2, d / 2 - r);
    shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
    shape.lineTo(-w / 2 + r, d / 2);
    shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    shape.lineTo(-w / 2, -d / 2 + r);
    shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: 0.96,
      bevelEnabled: false,
      curveSegments: 16,
    });
    const top = new THREE.ExtrudeGeometry(shape, {
      depth: 0.065,
      bevelEnabled: false,
      curveSegments: 16,
    });
    return { body, top };
  }, []);

  useEffect(() => {
    return () => {
      projectsTex.dispose();
      counterGeo.body.dispose();
      counterGeo.top.dispose();
    };
  }, [projectsTex, counterGeo]);

  return (
    <group>
      {/* 前台主体 */}
      <group
        position={[RECEPTION_POS.x, 0, RECEPTION_POS.z]}
        {...frontHandlers.handlers}
      >
        <mesh
          geometry={counterGeo.body}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={COLORS.coral}
            emissive={frontHandlers.hovered ? COLORS.coral : '#000000'}
            emissiveIntensity={frontHandlers.hovered ? 0.16 : 0}
            roughness={0.44}
          />
        </mesh>
        <mesh
          geometry={counterGeo.top}
          position={[0, 0.96, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#ffffff" roughness={0.26} />
        </mesh>
        {/* 前台发光饰条 */}
        <mesh position={[0, 0.5, 0.54]}>
          <boxGeometry args={[2.55, 0.042, 0.03]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      </group>

      {/* 前台旁项目电脑（点击推近进入 Finder；激活时屏幕切换为暗底以承载 DOM 界面） */}
      <group
        position={[
          PROJECTS_MONITOR_SPEC.position[0],
          PROJECTS_MONITOR_SPEC.position[1],
          PROJECTS_MONITOR_SPEC.position[2],
        ]}
        rotation={[0, PROJECTS_MONITOR_SPEC.rotationY, 0]}
        {...compHandlers.handlers}
      >
        <mesh position={[0, 0.015, 0]} castShadow>
          <boxGeometry args={[0.32, 0.024, 0.2]} />
          <meshStandardMaterial
            color="#9aa3b2"
            roughness={0.3}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[0, 0.16, -0.02]} castShadow>
          <boxGeometry args={[0.065, 0.28, 0.05]} />
          <meshStandardMaterial
            color="#9aa3b2"
            roughness={0.3}
            metalness={0.78}
          />
        </mesh>
        <mesh
          position={[
            PROJECTS_MONITOR_SPEC.bezelLocalCenter[0],
            PROJECTS_MONITOR_SPEC.bezelLocalCenter[1],
            PROJECTS_MONITOR_SPEC.bezelLocalCenter[2],
          ]}
          castShadow
        >
          <boxGeometry
            args={[
              PROJECTS_MONITOR_SPEC.bezelWidth,
              PROJECTS_MONITOR_SPEC.bezelHeight,
              PROJECTS_MONITOR_SPEC.bezelDepth,
            ]}
          />
          <meshStandardMaterial
            color="#1b2230"
            emissive={compHandlers.hovered ? '#38bdf8' : '#000000'}
            emissiveIntensity={compHandlers.hovered ? 0.35 : 0}
            roughness={0.3}
            metalness={0.62}
          />
        </mesh>
        {/* 显示器右下角电源指示灯 */}
        <mesh position={[0.39, 0.114, 0.024]}>
          <sphereGeometry args={[0.007, 10, 10]} />
          <meshBasicMaterial
            color={props.projectsScreenActive ? '#38bdf8' : '#12b5a6'}
            toneMapped={false}
          />
        </mesh>
        <mesh
          position={[
            PROJECTS_MONITOR_SPEC.screenLocalCenter[0],
            PROJECTS_MONITOR_SPEC.screenLocalCenter[1],
            PROJECTS_MONITOR_SPEC.screenLocalCenter[2],
          ]}
        >
          <planeGeometry
            args={[
              PROJECTS_MONITOR_SPEC.screenWidth,
              PROJECTS_MONITOR_SPEC.screenHeight,
            ]}
          />
          {props.projectsScreenActive ? (
            <meshBasicMaterial
              key="screen-active"
              color="#0a1120"
              toneMapped={false}
            />
          ) : (
            <meshBasicMaterial
              key="screen-preview"
              color="#ffffff"
              map={projectsTex}
              toneMapped={false}
            />
          )}
        </mesh>
      </group>
    </group>
  );
}

/** 咖啡吧彩蛋（意式咖啡机、杯组与微弱蒸汽）。 */
export function CoffeeBarUnit(props: {
  animate: boolean;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const { hovered, handlers } = usePointerHandlers(
    'coffee',
    props.onInteract,
    props.onHoverTarget,
  );
  const steamRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!props.animate || !steamRef.current) return;
    const p = (state.clock.elapsedTime * 0.42) % 1;
    steamRef.current.position.y = 1.18 + p * 0.24;
    steamRef.current.scale.setScalar(0.6 + p * 0.8);
    const mat = steamRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.sin(p * Math.PI) * 0.28;
  });

  return (
    <group
      position={[COFFEE_POS.x, 0, COFFEE_POS.z]}
      rotation={[0, -Math.PI / 2, 0]}
      {...handlers}
    >
      {/* 吧台木柜 */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.15, 0.92, 0.82]} />
        <meshStandardMaterial color="#f5efe6" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.22, 0.06, 0.88]} />
        <meshStandardMaterial color="#d9b482" roughness={0.42} />
      </mesh>
      {/* 意式咖啡机（拉丝钢灰机身 + 镀铬冲煮头 + 珊瑚红咖啡杯） */}
      <group position={[-0.25, 0.97, -0.05]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.52, 0.44, 0.36]} />
          <meshStandardMaterial
            color="#3e4b61"
            emissive={hovered ? '#ffc233' : '#000000'}
            emissiveIntensity={hovered ? 0.25 : 0}
            roughness={0.32}
            metalness={0.52}
          />
        </mesh>
        <mesh position={[0, 0.36, 0.2]}>
          <boxGeometry args={[0.44, 0.09, 0.06]} />
          <meshStandardMaterial
            color="#e2e8f0"
            roughness={0.22}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[0, 0.02, 0.14]}>
          <boxGeometry args={[0.42, 0.04, 0.18]} />
          <meshStandardMaterial
            color="#cbd5e1"
            roughness={0.28}
            metalness={0.7}
          />
        </mesh>
        {/* 绿色就绪指示灯 */}
        <mesh position={[0.17, 0.39, 0.235]}>
          <sphereGeometry args={[0.016, 10, 10]} />
          <meshBasicMaterial color="#12b5a6" toneMapped={false} />
        </mesh>
        {/* 接咖啡杯 */}
        <mesh position={[0, 0.085, 0.16]} castShadow>
          <cylinderGeometry args={[0.05, 0.044, 0.095, 14]} />
          <meshStandardMaterial color={COLORS.coral} roughness={0.36} />
        </mesh>
      </group>
      {/* 右侧杯架与咖啡豆罐 */}
      <mesh position={[0.52, 1.07, 0.02]} castShadow>
        <cylinderGeometry args={[0.09, 0.09, 0.2, 16]} />
        <meshStandardMaterial color={COLORS.teal} roughness={0.42} />
      </mesh>
      <mesh position={[0.74, 1.03, 0.12]} castShadow>
        <cylinderGeometry args={[0.055, 0.05, 0.12, 14]} />
        <meshStandardMaterial color={COLORS.sun} roughness={0.4} />
      </mesh>
      {props.animate ? (
        <mesh ref={steamRef} position={[-0.25, 1.24, 0.1]}>
          <sphereGeometry args={[0.042, 10, 10]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}

const SHELF_ROWS = [
  { y: 0.645, bookColor: COLORS.cobalt, gemColor: COLORS.teal, glow: false },
  { y: 1.205, bookColor: COLORS.coral, gemColor: COLORS.teal, glow: false },
  { y: 1.765, bookColor: COLORS.teal, gemColor: '#ffc233', glow: true },
] as const;

/** 依附于左侧青绿墙的两处轻彩蛋：GitHub 贡献墙大屏与战术白板（随左墙同步淡出隐藏）。 */
export function LeftWallEasterEggs(props: {
  contributions: Contributions | null;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const wallTex = useMemo(
    () => createGithubWallTexture(props.contributions),
    [props.contributions],
  );
  const boardTex = useMemo(() => createWhiteboardTexture(), []);
  const wallHandlers = usePointerHandlers(
    'easter:github-wall',
    props.onInteract,
    props.onHoverTarget,
  );
  const boardHandlers = usePointerHandlers(
    'easter:whiteboard',
    props.onInteract,
    props.onHoverTarget,
  );

  useEffect(() => () => wallTex.dispose(), [wallTex]);
  useEffect(() => () => boardTex.dispose(), [boardTex]);

  return (
    <group>
      {/* 1. 左墙 GitHub 贡献墙大屏 */}
      <group
        position={[GITHUB_WALL_POS.x, 2.35, GITHUB_WALL_POS.z]}
        rotation={[0, Math.PI / 2, 0]}
        {...wallHandlers.handlers}
      >
        <mesh castShadow>
          <boxGeometry args={[3.1, 1.5, 0.08]} />
          <meshStandardMaterial
            color="#1e293b"
            emissive={wallHandlers.hovered ? '#12b5a6' : '#000000'}
            emissiveIntensity={wallHandlers.hovered ? 0.35 : 0}
            roughness={0.35}
            metalness={0.5}
          />
        </mesh>
        <mesh position={[0, 0, 0.048]}>
          <planeGeometry args={[2.95, 1.38]} />
          <meshBasicMaterial map={wallTex} toneMapped={false} />
        </mesh>
      </group>

      {/* 3. 战术白板 */}
      <group
        position={[WHITEBOARD_POS.x, 0, WHITEBOARD_POS.z]}
        rotation={[0, Math.PI / 2 - 0.18, 0]}
        {...boardHandlers.handlers}
      >
        <mesh position={[0, 1.42, 0]} castShadow>
          <boxGeometry args={[1.65, 1.12, 0.05]} />
          <meshStandardMaterial
            color="#e2e8f0"
            emissive={boardHandlers.hovered ? '#2f6bff' : '#000000'}
            emissiveIntensity={boardHandlers.hovered ? 0.25 : 0}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 1.42, 0.03]}>
          <planeGeometry args={[1.55, 1.03]} />
          <meshBasicMaterial map={boardTex} toneMapped={false} />
        </mesh>
        <mesh position={[-0.72, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.12, 10]} />
          <meshStandardMaterial
            color="#475569"
            roughness={0.35}
            metalness={0.7}
          />
        </mesh>
        <mesh position={[0.72, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.12, 10]} />
          <meshStandardMaterial
            color="#475569"
            roughness={0.35}
            metalness={0.7}
          />
        </mesh>
      </group>
    </group>
  );
}

/** 室内地板侧的两处轻彩蛋：窗边绿植角、右侧开放式工作室陈列架。 */
export function FloorEasterEggs(props: {
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const shelfHandlers = usePointerHandlers(
    'easter:trophy-shelf',
    props.onInteract,
    props.onHoverTarget,
  );

  return (
    <group>
      {/* 2. 窗边绿植角（带黄铜浇水壶） */}
      <group>
        <OfficePlant
          kind="monstera"
          x={WINDOW_PLANT_POS.x}
          z={WINDOW_PLANT_POS.z}
          scale={1.32}
          potColor={COLORS.sun}
          interactTarget="easter:window-plant"
          onInteract={props.onInteract}
          onHoverTarget={props.onHoverTarget}
        />
        <mesh
          position={[
            WINDOW_PLANT_POS.x + 0.52,
            0.14,
            WINDOW_PLANT_POS.z + 0.34,
          ]}
          castShadow
        >
          <cylinderGeometry args={[0.1, 0.12, 0.24, 16]} />
          <meshStandardMaterial
            color="#d9a441"
            roughness={0.28}
            metalness={0.78}
          />
        </mesh>
      </group>

      {/* 4. 右侧开放式工作室陈列架（真正镂空隔层 + 彩色书籍与几何奖杯） */}
      <group
        position={[TROPHY_SHELF_POS.x, 0, TROPHY_SHELF_POS.z]}
        rotation={[0, -Math.PI / 2, 0]}
        {...shelfHandlers.handlers}
      >
        {/* 薄背板与两侧立柱 */}
        <mesh position={[0, 1.08, -0.18]} castShadow receiveShadow>
          <boxGeometry args={[1.86, 2.16, 0.04]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive={shelfHandlers.hovered ? '#ffc233' : '#000000'}
            emissiveIntensity={shelfHandlers.hovered ? 0.16 : 0}
            roughness={0.48}
          />
        </mesh>
        <mesh position={[-0.9, 1.08, 0]} castShadow>
          <boxGeometry args={[0.06, 2.16, 0.4]} />
          <meshStandardMaterial color="#e8cfa8" roughness={0.45} />
        </mesh>
        <mesh position={[0.9, 1.08, 0]} castShadow>
          <boxGeometry args={[0.06, 2.16, 0.4]} />
          <meshStandardMaterial color="#e8cfa8" roughness={0.45} />
        </mesh>
        {/* 四层木隔板 */}
        {[0.06, 0.62, 1.18, 1.74, 2.14].map((y) => (
          <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.86, 0.05, 0.4]} />
            <meshStandardMaterial color="#e8cfa8" roughness={0.44} />
          </mesh>
        ))}
        {/* 各层书籍、小绿植与发光几何奖杯 */}
        {SHELF_ROWS.map((row) => (
          <group key={row.y} position={[0, row.y, 0.02]}>
            <mesh position={[-0.64, 0.14, 0]} castShadow>
              <boxGeometry args={[0.1, 0.28, 0.22]} />
              <meshStandardMaterial color={row.bookColor} roughness={0.48} />
            </mesh>
            <mesh position={[-0.51, 0.12, 0]} castShadow>
              <boxGeometry args={[0.09, 0.24, 0.22]} />
              <meshStandardMaterial color={COLORS.sun} roughness={0.48} />
            </mesh>
            <mesh
              position={[-0.39, 0.13, 0]}
              rotation={[0, 0, -0.12]}
              castShadow
            >
              <boxGeometry args={[0.08, 0.26, 0.22]} />
              <meshStandardMaterial color={COLORS.violet} roughness={0.48} />
            </mesh>
            <mesh position={[0.08, 0.11, 0]} castShadow>
              <boxGeometry args={[0.32, 0.22, 0.24]} />
              <meshStandardMaterial color="#334155" roughness={0.42} />
            </mesh>
            <mesh position={[0.56, 0.14, 0.02]} castShadow>
              <octahedronGeometry args={[0.12, 0]} />
              <meshStandardMaterial
                color={row.gemColor}
                emissive={row.glow ? '#ffc233' : '#000000'}
                emissiveIntensity={row.glow ? 0.3 : 0}
                roughness={0.22}
                metalness={0.68}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** 装饰绿植群（围绕落地窗与角落营造鲜活开放式工作室氛围）。 */
export function OfficeDecorPlants() {
  return (
    <group>
      <OfficePlant
        kind="fiddle"
        x={-2.5}
        z={-4.65}
        scale={1.08}
        potColor={COLORS.teal}
      />
      <OfficePlant
        kind="snake"
        x={1.05}
        z={-4.65}
        scale={0.96}
        potColor={COLORS.cobalt}
      />
      <OfficePlant
        kind="monstera"
        x={6.85}
        z={-4.45}
        scale={1.18}
        potColor={COLORS.coral}
      />
      <OfficePlant
        kind="bush"
        x={7.2}
        z={3.9}
        scale={1.05}
        potColor={COLORS.white}
      />
      <OfficePlant
        kind="fiddle"
        x={-7.25}
        z={-1.6}
        scale={1.0}
        potColor={COLORS.white}
      />
      <OfficePlant
        kind="snake"
        x={-1.95}
        z={4.65}
        scale={0.88}
        potColor={COLORS.violet}
      />
    </group>
  );
}
