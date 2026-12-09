/**
 * 依赖输入：当前阶段 stage、业务工位列表、天色光照、操控模式、移动输入 ref、交互触发与近距回调。
 * 目标输出：可交互的悬浮剖面模型科技办公室 3D 场景（360° 自由轨道视角、触控与桌面拖动旋转缩放、
 *   自由走动 AABB 碰撞与开放边边界夹取、点地自动寻路、固定机位切换、员工挥手、前台推近+全息光环、电脑推进），
 *   并导出可复用的纯布景组件供主屏直播渲染。
 * 任务边界：不管理 HTML 面板或页面路由，仅发 onInteract / onStageRequest / onNearbyChange 事件。
 */
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import {
  type ComponentRef,
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { WALL_INTERACT_TARGETS, type WallId } from '#/lib/cutaway-walls.ts';
import type { Contributions } from '#/lib/github-data.ts';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  buildOfficeBeacons,
  buildOfficeInteractables,
  buildOfficeObstacles,
  type CameraPose,
  type CameraPresetId,
  CEO_POS,
  clampOrbitTarget,
  computeBusinessFocusPose,
  computeChatCameraPose,
  computeFreeFollowPose,
  computeOfficePresetPose,
  createInitialWalker,
  findNearestInteractable,
  interactableAnchor3D,
  type OfficeDeskSlot,
  type OfficeInteractablePoint,
  type OfficeWalkerState,
  ORBIT_MAX_DISTANCE,
  ORBIT_MAX_POLAR,
  ORBIT_MIN_DISTANCE,
  ORBIT_MIN_POLAR,
  PROJECTS_CAMERA_POSE,
  resolveOfficeCollision,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryStage,
  stepCameraPose,
  stepOfficeWalker,
  type WalkInput,
  type WalkTarget,
} from '#/lib/story-office-layout.ts';
import type { OfficeLightingSpec } from '#/lib/story-time.ts';
import { MannequinFigure } from './mannequin.tsx';
import {
  BusinessDeskUnit,
  CoffeeBarUnit,
  FloorEasterEggs,
  InteractBeacon,
  LeftWallEasterEggs,
  OfficeDecorPlants,
  OfficeShell,
  ReceptionArea,
} from './office-props.tsx';

function applyCameraPoseImmediate(
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
  pose: CameraPose,
): void {
  camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
  lookRef.set(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
  camera.lookAt(lookRef);
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
}

function dampCameraPose(
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
  pose: CameraPose,
  lambda: number,
  dt: number,
): boolean {
  const current: CameraPose = {
    position: [camera.position.x, camera.position.y, camera.position.z],
    lookAt: [lookRef.x, lookRef.y, lookRef.z],
    fov: camera instanceof THREE.PerspectiveCamera ? camera.fov : pose.fov,
  };
  const step = stepCameraPose(current, pose, lambda, dt);
  camera.position.set(
    step.pose.position[0],
    step.pose.position[1],
    step.pose.position[2],
  );
  lookRef.set(step.pose.lookAt[0], step.pose.lookAt[1], step.pose.lookAt[2]);
  camera.lookAt(lookRef);
  if (camera instanceof THREE.PerspectiveCamera && step.fovChanged) {
    camera.fov = step.pose.fov;
    camera.updateProjectionMatrix();
  }
  return step.settled;
}

function updateOfficeCamera(params: {
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  targetPose: CameraPose;
  dt: number;
  instant: boolean;
  onDemand: boolean;
  invalidate: () => void;
}): boolean {
  if (params.instant) {
    applyCameraPoseImmediate(params.camera, params.lookRef, params.targetPose);
    return true;
  }
  const settled = dampCameraPose(
    params.camera,
    params.lookRef,
    params.targetPose,
    6.2,
    params.dt,
  );
  // 按需渲染档位只在有变化时出帧：镜头还没落到目标机位就继续要下一帧。
  if (params.onDemand && !settled) {
    params.invalidate();
  }
  return settled;
}

/** 办公室同步光照（日光/月光、天空半球光、室内暖色补光）。 */
export function OfficeLighting(props: {
  lighting: OfficeLightingSpec;
  enableShadows: boolean;
}) {
  const l = props.lighting;
  return (
    <>
      <color attach="background" args={[l.fogColor]} />
      <fog attach="fog" args={[l.fogColor, 26, 62]} />
      <hemisphereLight args={[l.hemiSky, l.hemiGround, l.hemiIntensity]} />
      <directionalLight
        position={[l.sunPosition[0], l.sunPosition[1], l.sunPosition[2]]}
        color={l.sunColor}
        intensity={l.sunIntensity}
        castShadow={props.enableShadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-10, 10, 8, -8, 1, 28]}
        />
      </directionalLight>
      {/* 室内暖色吊灯与前台科技补光，傍晚与夜间渐亮 */}
      <pointLight
        position={[-2.8, 3.8, 0.2]}
        color="#fff0d6"
        intensity={1.1 + l.interiorLampIntensity * 2.4}
        distance={14}
        decay={1.6}
      />
      <pointLight
        position={[3.4, 3.5, -0.8]}
        color="#d8f0ff"
        intensity={1.0 + l.interiorLampIntensity * 2.2}
        distance={13}
        decay={1.6}
      />
      <pointLight
        position={[6.0, 2.8, 1.8]}
        color="#ffd4a3"
        intensity={0.7 + l.interiorLampIntensity * 1.6}
        distance={9}
        decay={1.7}
      />
    </>
  );
}

function DeskSlotWithMannequin(props: {
  slot: OfficeDeskSlot;
  focusedTarget?: StoryInteractTarget | null;
  greetingId?: StoryInteractTarget | null;
  animate: boolean;
  playerPosRef?: MutableRefObject<readonly [number, number]>;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
}) {
  const biz = props.slot.business;
  const bizTarget: StoryInteractTarget | null = biz
    ? `business:${biz.id}`
    : null;
  const isFocused = Boolean(bizTarget && props.focusedTarget === bizTarget);
  const isGreeting =
    isFocused || Boolean(bizTarget && props.greetingId === bizTarget);
  const handleMannequinClick =
    bizTarget && props.onInteract
      ? () => props.onInteract?.(bizTarget)
      : undefined;
  const handleMannequinHover =
    bizTarget && props.onHoverTarget
      ? (hovered: boolean) => props.onHoverTarget?.(hovered ? bizTarget : null)
      : undefined;

  return (
    <group>
      <BusinessDeskUnit
        slot={props.slot}
        focused={isFocused}
        onInteract={props.onInteract}
        onHoverTarget={props.onHoverTarget}
      />
      {biz && bizTarget ? (
        <MannequinFigure
          position={[props.slot.seatX, 0, props.slot.seatZ]}
          rotationY={props.slot.rotationY + Math.PI}
          accentColor={props.slot.color}
          seated
          phaseOffset={props.slot.slotIndex * 2.15}
          greeting={isGreeting}
          animate={props.animate}
          playerPosRef={props.playerPosRef}
          onClick={handleMannequinClick}
          onHoverChange={handleMannequinHover}
        />
      ) : null}
    </group>
  );
}

const LEFT_WALL_TARGET_SET = new Set<StoryInteractTarget>(
  WALL_INTERACT_TARGETS.left,
);

/** 纯办公室 3D 内容层：同时用于主舞台渲染与首页主屏实时 RenderTarget 直播。 */
export function OfficeWorldContent(props: {
  desks: readonly OfficeDeskSlot[];
  lighting: OfficeLightingSpec;
  contributions: Contributions | null;
  enableShadows: boolean;
  compactSky?: boolean;
  enableWallCutaway?: boolean;
  instantCutaway?: boolean;
  onDemand?: boolean;
  animate: boolean;
  showBeacons?: boolean;
  focusedTarget?: StoryInteractTarget | null;
  greetingId?: StoryInteractTarget | null;
  ceoHaloActive?: boolean;
  playerPosRef?: MutableRefObject<readonly [number, number]>;
  onWallHiddenChange?: (wallId: WallId, hidden: boolean) => void;
  onInteract?: (target: StoryInteractTarget) => void;
  onHoverTarget?: (target: StoryInteractTarget | null) => void;
  onFloorClick?: (x: number, z: number) => void;
}) {
  const leftWallOpacityRef = useRef(1);
  const beacons = useMemo(
    () => (props.showBeacons ? buildOfficeBeacons(props.desks) : []),
    [props.showBeacons, props.desks],
  );
  const leftWallBeacons = useMemo(
    () => beacons.filter((b) => LEFT_WALL_TARGET_SET.has(b.id)),
    [beacons],
  );
  const floorBeacons = useMemo(
    () => beacons.filter((b) => !LEFT_WALL_TARGET_SET.has(b.id)),
    [beacons],
  );

  return (
    <group>
      <OfficeLighting
        lighting={props.lighting}
        enableShadows={props.enableShadows}
      />
      <OfficeShell
        lighting={props.lighting}
        compactSky={props.compactSky}
        cutawayEnabled={props.enableWallCutaway}
        instantCutaway={props.instantCutaway}
        onDemand={props.onDemand}
        cutawayScanKey={props.showBeacons ? 'beacons-on' : 'beacons-off'}
        leftWallOpacityRef={leftWallOpacityRef}
        onWallHiddenChange={props.onWallHiddenChange}
        onFloorClick={props.onFloorClick}
        leftWallChildren={
          <>
            <LeftWallEasterEggs
              contributions={props.contributions}
              onInteract={props.onInteract}
              onHoverTarget={props.onHoverTarget}
            />
            {leftWallBeacons.map((beacon, idx) => (
              <InteractBeacon
                key={beacon.id}
                position={beacon.position}
                color={beacon.color}
                phase={idx * 0.9}
                animate={props.animate}
                opacityScaleRef={leftWallOpacityRef}
                target={beacon.id}
                onInteract={props.onInteract}
                onHoverTarget={props.onHoverTarget}
              />
            ))}
          </>
        }
      />
      <OfficeDecorPlants />
      <ReceptionArea
        onInteract={props.onInteract}
        onHoverTarget={props.onHoverTarget}
      />
      <CoffeeBarUnit
        animate={props.animate}
        onInteract={props.onInteract}
        onHoverTarget={props.onHoverTarget}
      />
      <FloorEasterEggs
        onInteract={props.onInteract}
        onHoverTarget={props.onHoverTarget}
      />

      {/* 业务工位与 C 风格人偶 */}
      {props.desks.map((slot) => (
        <DeskSlotWithMannequin
          key={slot.slotIndex}
          slot={slot}
          focusedTarget={props.focusedTarget}
          greetingId={props.greetingId}
          animate={props.animate}
          playerPosRef={props.playerPosRef}
          onInteract={props.onInteract}
          onHoverTarget={props.onHoverTarget}
        />
      ))}

      {/* 前台接待员小码（珊瑚+金色带，聚焦/对话时开启全息光环） */}
      <MannequinFigure
        position={[CEO_POS.x, 0, CEO_POS.z]}
        rotationY={0}
        accentColor="#ff6b5a"
        secondaryColor="#ffc233"
        seated={false}
        isCeo
        phaseOffset={0.5}
        greeting={Boolean(
          props.ceoHaloActive || props.greetingId === 'frontdesk',
        )}
        haloActive={Boolean(props.ceoHaloActive)}
        animate={props.animate}
        playerPosRef={props.playerPosRef}
        onClick={
          props.onInteract ? () => props.onInteract?.('frontdesk') : undefined
        }
        onHoverChange={
          props.onHoverTarget
            ? (hovered) => props.onHoverTarget?.(hovered ? 'frontdesk' : null)
            : undefined
        }
      />

      {/* 场景内地板侧可互动物体的微亮呼吸提示光点 */}
      {floorBeacons.map((beacon, idx) => (
        <InteractBeacon
          key={beacon.id}
          position={beacon.position}
          color={beacon.color}
          phase={idx * 0.9}
          animate={props.animate}
          target={beacon.id}
          onInteract={props.onInteract}
          onHoverTarget={props.onHoverTarget}
        />
      ))}
    </group>
  );
}

function WalkTargetMarker(props: { target: WalkTarget | null }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current) return;
    const s = 0.88 + Math.sin(state.clock.elapsedTime * 5) * 0.12;
    ringRef.current.scale.setScalar(s);
  });
  if (!props.target) return null;
  return (
    <mesh
      ref={ringRef}
      position={[props.target.x, 0.028, props.target.z]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[0.18, 0.27, 28]} />
      <meshBasicMaterial
        color="#38bdf8"
        transparent
        opacity={0.85}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function resolveTargetCameraPose(params: {
  stage: StoryStage;
  controlMode: StoryControlMode;
  preset: CameraPresetId;
  focus: StoryInteractTarget | null;
  desks: readonly OfficeDeskSlot[];
  walker: OfficeWalkerState;
  aspect: number;
  viewportWidth: number;
}): CameraPose {
  if (params.stage === 'chat') {
    return computeChatCameraPose(params.aspect, params.viewportWidth);
  }
  if (params.stage === 'projects') return PROJECTS_CAMERA_POSE;
  if (params.controlMode === 'fixed') {
    if (params.focus?.startsWith('business:')) {
      const bizId = params.focus.slice('business:'.length);
      const slot = params.desks.find((d) => d.business?.id === bizId);
      if (slot) return computeBusinessFocusPose(slot);
    }
    return computeOfficePresetPose(params.preset, params.aspect, params.desks);
  }
  return computeFreeFollowPose(params.walker, params.aspect);
}

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

const ORBIT_TOUCHES = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
} as const;

function captureCurrentPose(
  camera: THREE.Camera,
  lookAt: THREE.Vector3,
): CameraPose {
  return {
    position: [camera.position.x, camera.position.y, camera.position.z],
    lookAt: [lookAt.x, lookAt.y, lookAt.z],
    fov: camera instanceof THREE.PerspectiveCamera ? camera.fov : 42,
  };
}

function resolveStageTransitionPose(params: {
  prevStage: StoryStage;
  stage: StoryStage;
  controlMode: StoryControlMode;
  targetPose: CameraPose;
  savedOrbitPose: CameraPose | null;
}): CameraPose {
  const returningToFreeOffice =
    params.stage === 'office' &&
    params.prevStage !== 'office' &&
    params.controlMode === 'free' &&
    params.savedOrbitPose !== null;
  return returningToFreeOffice && params.savedOrbitPose
    ? params.savedOrbitPose
    : params.targetPose;
}

function shiftOrbitWithWalkerStep(params: {
  stepX: number;
  stepZ: number;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
}): void {
  if (Math.hypot(params.stepX, params.stepZ) <= 1e-4) return;
  params.transitionTargetRef.current = null;
  const baseTarget = params.controls?.target ?? params.lookRef;
  const clamped = clampOrbitTarget(
    baseTarget.x + params.stepX * 0.72,
    baseTarget.z + params.stepZ * 0.72,
  );
  const shiftX = clamped.x - baseTarget.x;
  const shiftZ = clamped.z - baseTarget.z;
  params.camera.position.x += shiftX;
  params.camera.position.z += shiftZ;
  params.lookRef.set(clamped.x, baseTarget.y, clamped.z);
  if (params.controls) {
    params.controls.target.copy(params.lookRef);
    params.controls.update();
  }
}

function stepOfficeCameraFrame(params: {
  stage: StoryStage;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  fixedStagePose: () => CameraPose;
  dt: number;
  instant: boolean;
  onDemand: boolean;
  invalidate: () => void;
}): void {
  if (params.stage === 'chat' || params.stage === 'projects') {
    updateOfficeCamera({
      camera: params.camera,
      lookRef: params.lookRef,
      targetPose: params.fixedStagePose(),
      dt: params.dt,
      instant: params.instant,
      onDemand: params.onDemand,
      invalidate: params.invalidate,
    });
    if (params.controls) params.controls.target.copy(params.lookRef);
    return;
  }
  const activeTransition = params.transitionTargetRef.current;
  if (!activeTransition) {
    if (params.controls) params.lookRef.copy(params.controls.target);
    return;
  }
  const settled = updateOfficeCamera({
    camera: params.camera,
    lookRef: params.lookRef,
    targetPose: activeTransition,
    dt: params.dt,
    instant: params.instant,
    onDemand: params.onDemand,
    invalidate: params.invalidate,
  });
  if (params.controls) {
    params.controls.target.copy(params.lookRef);
    params.controls.update();
  }
  if (settled) params.transitionTargetRef.current = null;
}

const WORLD_TAG_PROJ = new THREE.Vector3();

function projectWorldTagToDom(
  active: boolean,
  targetId: StoryInteractTarget | null,
  desks: readonly OfficeDeskSlot[],
  camera: THREE.Camera,
  node: HTMLElement | null,
): void {
  if (!active || !node || !targetId) return;
  const anchor = interactableAnchor3D(targetId, desks);
  if (!anchor) return;
  WORLD_TAG_PROJ.set(anchor[0], anchor[1], anchor[2]).project(camera);
  if (WORLD_TAG_PROJ.z > 1) {
    node.style.visibility = 'hidden';
    return;
  }
  const xPct = Math.max(12, Math.min(88, (WORLD_TAG_PROJ.x * 0.5 + 0.5) * 100));
  const yPct = Math.max(
    14,
    Math.min(82, (-WORLD_TAG_PROJ.y * 0.5 + 0.5) * 100),
  );
  node.style.visibility = 'visible';
  node.style.left = `${xPct.toFixed(2)}%`;
  node.style.top = `${yPct.toFixed(2)}%`;
}

export type StoryOfficeSceneProps = {
  readonly stage: StoryStage;
  readonly desks: readonly OfficeDeskSlot[];
  readonly lighting: OfficeLightingSpec;
  readonly contributions: Contributions | null;
  readonly tier: PerformanceTier;
  readonly lightweight: boolean;
  readonly reducedMotion?: boolean;
  readonly controlMode: StoryControlMode;
  readonly cameraPreset: CameraPresetId;
  readonly focus: StoryInteractTarget | null;
  readonly isTouch: boolean;
  readonly walkInputRef: MutableRefObject<WalkInput>;
  readonly worldTagAnchorRef?: MutableRefObject<HTMLElement | null>;
  readonly onInteractTrigger: (target: StoryInteractTarget) => void;
  readonly onNearbyChange: (item: OfficeInteractablePoint | null) => void;
  readonly onHoverTargetChange?: (item: OfficeInteractablePoint | null) => void;
};

function syncNearbyInteractable(
  walker: OfficeWalkerState,
  interactables: readonly OfficeInteractablePoint[],
  lastNearbyIdRef: MutableRefObject<StoryInteractTarget | null>,
  onNearbyChange: (item: OfficeInteractablePoint | null) => void,
): void {
  const nearest = findNearestInteractable(walker.x, walker.z, interactables);
  const nextId = nearest?.id ?? null;
  if (nextId !== lastNearbyIdRef.current) {
    lastNearbyIdRef.current = nextId;
    onNearbyChange(nearest);
  }
}

function advanceFreeWalkFrame(params: {
  walker: OfficeWalkerState;
  input: WalkInput;
  walkTargetRef: MutableRefObject<WalkTarget | null>;
  playerPosRef: MutableRefObject<readonly [number, number]>;
  lastNearbyIdRef: MutableRefObject<StoryInteractTarget | null>;
  obstacles: ReturnType<typeof buildOfficeObstacles>;
  interactables: readonly OfficeInteractablePoint[];
  dt: number;
  onDemand: boolean;
  onClearMarker: () => void;
  onArriveInteract: (target: StoryInteractTarget) => void;
  onNearbyChange: (item: OfficeInteractablePoint | null) => void;
  invalidate: () => void;
}): void {
  const { walker, input, walkTargetRef } = params;
  if (Math.hypot(input.moveX, input.moveZ) > 0.08 && walkTargetRef.current) {
    walkTargetRef.current = null;
    params.onClearMarker();
  }
  const { arrived } = stepOfficeWalker(
    walker,
    input,
    walkTargetRef.current,
    params.dt,
    params.obstacles,
  );
  if (arrived && walkTargetRef.current) {
    const queued = walkTargetRef.current.onArriveInteract;
    walkTargetRef.current = null;
    params.onClearMarker();
    if (queued) params.onArriveInteract(queued);
  }
  params.playerPosRef.current = [walker.x, walker.z];
  syncNearbyInteractable(
    walker,
    params.interactables,
    params.lastNearbyIdRef,
    params.onNearbyChange,
  );
  const moving = walker.speed > 0.05 || Boolean(walkTargetRef.current);
  if (params.onDemand && moving) params.invalidate();
}

export function StoryOfficeScene(props: StoryOfficeSceneProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

  const obstacles = useMemo(
    () => buildOfficeObstacles(props.desks),
    [props.desks],
  );
  const interactables = useMemo(
    () => buildOfficeInteractables(props.desks),
    [props.desks],
  );

  const walkerRef = useRef<OfficeWalkerState>(createInitialWalker());
  const playerPosRef = useRef<readonly [number, number]>([
    walkerRef.current.x,
    walkerRef.current.z,
  ]);
  const walkTargetRef = useRef<WalkTarget | null>(null);
  const [walkMarker, setWalkMarker] = useState<WalkTarget | null>(null);
  const lookRef = useRef(new THREE.Vector3(0, 0.9, -0.35));
  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const transitionTargetRef = useRef<CameraPose | null>(null);
  const savedOrbitPoseRef = useRef<CameraPose | null>(null);
  const prevStageRef = useRef<StoryStage>(props.stage);
  const mountedRef = useRef(false);
  const lastNearbyIdRef = useRef<StoryInteractTarget | null>(null);
  const hoveredIdRef = useRef<StoryInteractTarget | null>(null);

  const [greetingId, setGreetingId] = useState<StoryInteractTarget | null>(
    null,
  );
  const greetingUntilRef = useRef(0);

  const handleHoverTarget = useCallback(
    (target: StoryInteractTarget | null) => {
      if (hoveredIdRef.current === target) return;
      hoveredIdRef.current = target;
      const point = target
        ? (interactables.find((item) => item.id === target) ?? null)
        : null;
      props.onHoverTargetChange?.(point);
      invalidate();
    },
    [interactables, props.onHoverTargetChange, invalidate],
  );

  const handleWallHiddenChange = useCallback(
    (wallId: WallId, hidden: boolean) => {
      if (!hidden) return;
      const wallTargets = WALL_INTERACT_TARGETS[wallId];
      if (hoveredIdRef.current && wallTargets.includes(hoveredIdRef.current)) {
        document.body.style.cursor = '';
        handleHoverTarget(null);
      }
    },
    [handleHoverTarget],
  );

  const aspect = size.height > 0 ? size.width / size.height : 1.6;
  const freeWalkEnabled =
    props.stage === 'office' && props.controlMode === 'free';
  const orbitEnabled = props.stage === 'office';
  const instantCamera = props.lightweight || Boolean(props.reducedMotion);

  const syncOrbitTarget = useCallback((target: THREE.Vector3) => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.target.copy(target);
    controls.update();
  }, []);

  // 首次挂载直接落到对应 stage 机位，并同步轨道控制器的注视点。
  // 后续 stage / 模式 / 预设 / 聚焦变化时启动平滑机位过渡；用户拖动时立即交出控制权。
  useEffect(() => {
    const targetPose = resolveTargetCameraPose({
      stage: props.stage,
      controlMode: props.controlMode,
      preset: props.cameraPreset,
      focus: props.focus,
      desks: props.desks,
      walker: walkerRef.current,
      aspect,
      viewportWidth: size.width,
    });

    if (!mountedRef.current) {
      mountedRef.current = true;
      prevStageRef.current = props.stage;
      applyCameraPoseImmediate(camera, lookRef.current, targetPose);
      syncOrbitTarget(lookRef.current);
      transitionTargetRef.current = null;
      invalidate();
      return;
    }

    const prevStage = prevStageRef.current;
    prevStageRef.current = props.stage;

    if (prevStage === 'office' && props.stage !== 'office') {
      lookRef.current.copy(controlsRef.current?.target ?? lookRef.current);
      savedOrbitPoseRef.current = captureCurrentPose(camera, lookRef.current);
    }

    transitionTargetRef.current = resolveStageTransitionPose({
      prevStage,
      stage: props.stage,
      controlMode: props.controlMode,
      targetPose,
      savedOrbitPose: savedOrbitPoseRef.current,
    });
    invalidate();
  }, [
    props.stage,
    props.controlMode,
    props.cameraPreset,
    props.focus,
    props.desks,
    aspect,
    size.width,
    camera,
    syncOrbitTarget,
    invalidate,
  ]);

  const handleOrbitStart = useCallback(() => {
    transitionTargetRef.current = null;
  }, []);

  const handleOrbitChange = useCallback(() => {
    const controls = controlsRef.current;
    if (controls) {
      lookRef.current.copy(controls.target);
    }
  }, []);

  // 离开 office 或切到 fixed 时清空自动寻路目标与近距提示。
  useEffect(() => {
    if (!freeWalkEnabled) {
      walkTargetRef.current = null;
      setWalkMarker(null);
      if (lastNearbyIdRef.current !== null) {
        lastNearbyIdRef.current = null;
        props.onNearbyChange(null);
      }
    }
    invalidate();
  }, [freeWalkEnabled, props.onNearbyChange, invalidate]);

  const fireInteraction = useCallback(
    (target: StoryInteractTarget) => {
      if (target.startsWith('business:') || target === 'frontdesk') {
        setGreetingId(target);
        greetingUntilRef.current = performance.now() + 2800;
      }
      props.onInteractTrigger(target);
      invalidate();
    },
    [props.onInteractTrigger, invalidate],
  );

  const handleObjectClick = useCallback(
    (target: StoryInteractTarget) => {
      // 移动端自由模式下点远处的交互物，先自动走到近旁再触发。
      if (freeWalkEnabled && props.isTouch) {
        const point = interactables.find((i) => i.id === target);
        if (point) {
          const dist = Math.hypot(
            walkerRef.current.x - point.x,
            walkerRef.current.z - point.z,
          );
          if (dist > point.triggerRadius) {
            const safe = resolveOfficeCollision(
              point.approachX,
              point.approachZ,
              0.48,
              obstacles,
            );
            const nextTarget: WalkTarget = {
              x: safe.x,
              z: safe.z,
              onArriveInteract: target,
            };
            walkTargetRef.current = nextTarget;
            setWalkMarker(nextTarget);
            invalidate();
            return;
          }
        }
      }
      fireInteraction(target);
    },
    [
      freeWalkEnabled,
      props.isTouch,
      interactables,
      obstacles,
      fireInteraction,
      invalidate,
    ],
  );

  const handleFloorClick = useCallback(
    (x: number, z: number) => {
      if (!freeWalkEnabled) return;
      const safe = resolveOfficeCollision(x, z, 0.48, obstacles);
      const nextTarget: WalkTarget = { x: safe.x, z: safe.z };
      walkTargetRef.current = nextTarget;
      setWalkMarker(nextTarget);
      invalidate();
    },
    [freeWalkEnabled, obstacles, invalidate],
  );

  const clearWalkMarker = useCallback(() => setWalkMarker(null), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const onDemand = props.tier === 'demand' || props.lightweight;
    const controls = controlsRef.current;

    if (greetingId && performance.now() > greetingUntilRef.current) {
      setGreetingId(null);
    }

    if (freeWalkEnabled) {
      const targetVec = controls?.target ?? lookRef.current;
      walkerRef.current.yaw = Math.atan2(
        camera.position.x - targetVec.x,
        camera.position.z - targetVec.z,
      );
      const prevX = walkerRef.current.x;
      const prevZ = walkerRef.current.z;
      advanceFreeWalkFrame({
        walker: walkerRef.current,
        input: props.walkInputRef.current,
        walkTargetRef,
        playerPosRef,
        lastNearbyIdRef,
        obstacles,
        interactables,
        dt,
        onDemand,
        onClearMarker: clearWalkMarker,
        onArriveInteract: fireInteraction,
        onNearbyChange: props.onNearbyChange,
        invalidate,
      });
      shiftOrbitWithWalkerStep({
        stepX: walkerRef.current.x - prevX,
        stepZ: walkerRef.current.z - prevZ,
        camera,
        lookRef: lookRef.current,
        controls,
        transitionTargetRef,
      });
    }

    stepOfficeCameraFrame({
      stage: props.stage,
      camera,
      lookRef: lookRef.current,
      controls,
      transitionTargetRef,
      fixedStagePose: () =>
        resolveTargetCameraPose({
          stage: props.stage,
          controlMode: props.controlMode,
          preset: props.cameraPreset,
          focus: props.focus,
          desks: props.desks,
          walker: walkerRef.current,
          aspect,
          viewportWidth: size.width,
        }),
      dt,
      instant: instantCamera,
      onDemand,
      invalidate,
    });

    projectWorldTagToDom(
      props.stage === 'office',
      hoveredIdRef.current ?? lastNearbyIdRef.current,
      props.desks,
      camera,
      props.worldTagAnchorRef?.current ?? null,
    );
  });

  const ceoHaloActive =
    props.stage === 'chat' ||
    props.focus === 'frontdesk' ||
    greetingId === 'frontdesk';

  return (
    <group>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={orbitEnabled}
        enablePan={false}
        enableRotate
        enableZoom
        enableDamping={!instantCamera}
        dampingFactor={0.08}
        rotateSpeed={0.72}
        zoomSpeed={0.85}
        minPolarAngle={ORBIT_MIN_POLAR}
        maxPolarAngle={ORBIT_MAX_POLAR}
        minDistance={ORBIT_MIN_DISTANCE}
        maxDistance={ORBIT_MAX_DISTANCE}
        minAzimuthAngle={Number.NEGATIVE_INFINITY}
        maxAzimuthAngle={Number.POSITIVE_INFINITY}
        touches={ORBIT_TOUCHES}
        onStart={handleOrbitStart}
        onChange={handleOrbitChange}
      />
      <OfficeWorldContent
        desks={props.desks}
        lighting={props.lighting}
        contributions={props.contributions}
        enableShadows={props.tier === 'full'}
        compactSky={props.tier !== 'full' || props.lightweight}
        enableWallCutaway
        instantCutaway={instantCamera}
        onDemand={props.tier === 'demand' || props.lightweight}
        showBeacons={props.stage === 'office'}
        animate={
          props.tier !== 'demand' && !props.lightweight && !props.reducedMotion
        }
        focusedTarget={props.focus}
        greetingId={greetingId}
        ceoHaloActive={ceoHaloActive}
        playerPosRef={playerPosRef}
        onWallHiddenChange={handleWallHiddenChange}
        onInteract={handleObjectClick}
        onHoverTarget={props.stage === 'office' ? handleHoverTarget : undefined}
        onFloorClick={freeWalkEnabled ? handleFloorClick : undefined}
      />
      <WalkTargetMarker target={walkMarker} />
    </group>
  );
}
