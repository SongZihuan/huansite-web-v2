/**
 * 依赖输入：当前阶段 stage、业务工位列表、天色光照、操控模式、移动输入 ref、交互触发与近距回调。
 * 目标输出：可交互的开放式科技办公室 3D 场景（自由走动 AABB 碰撞、拖拽微调视角、点地自动寻路、
 *   固定机位切换、员工挥手、前台推近+全息光环、电脑推进），并导出可复用的纯布景组件供主屏直播渲染。
 * 任务边界：不管理 HTML 面板或页面路由，仅发 onInteract / onStageRequest / onNearbyChange 事件。
 */
import { useFrame, useThree } from '@react-three/fiber';
import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import type { Contributions } from '#/lib/github-data.ts';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  buildOfficeInteractables,
  buildOfficeObstacles,
  type CameraPose,
  type CameraPresetId,
  CEO_POS,
  computeBusinessFocusPose,
  computeChatCameraPose,
  computeFreeFollowPose,
  computeOfficePresetPose,
  createInitialWalker,
  findNearestInteractable,
  type OfficeDeskSlot,
  type OfficeInteractablePoint,
  type OfficeWalkerState,
  PROJECTS_CAMERA_POSE,
  resolveOfficeCollision,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryStage,
  stepOfficeWalker,
  type WalkInput,
  type WalkTarget,
} from '#/lib/story-office-layout.ts';
import type { OfficeLightingSpec } from '#/lib/story-time.ts';
import { MannequinFigure } from './mannequin.tsx';
import {
  BusinessDeskUnit,
  CoffeeBarUnit,
  OfficeDecorPlants,
  OfficeEasterEggs,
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
  if (camera instanceof THREE.PerspectiveCamera) {
    if (Math.abs(camera.fov - pose.fov) > 0.05) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }
}

function dampCameraPose(
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
  pose: CameraPose,
  lambda: number,
  dt: number,
): void {
  camera.position.x = THREE.MathUtils.damp(
    camera.position.x,
    pose.position[0],
    lambda,
    dt,
  );
  camera.position.y = THREE.MathUtils.damp(
    camera.position.y,
    pose.position[1],
    lambda,
    dt,
  );
  camera.position.z = THREE.MathUtils.damp(
    camera.position.z,
    pose.position[2],
    lambda,
    dt,
  );
  const alpha = 1 - Math.exp(-lambda * dt);
  lookRef.x += (pose.lookAt[0] - lookRef.x) * alpha;
  lookRef.y += (pose.lookAt[1] - lookRef.y) * alpha;
  lookRef.z += (pose.lookAt[2] - lookRef.z) * alpha;
  camera.lookAt(lookRef);
  if (camera instanceof THREE.PerspectiveCamera) {
    const nextFov = THREE.MathUtils.damp(camera.fov, pose.fov, lambda, dt);
    if (Math.abs(camera.fov - nextFov) > 0.03) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }
}

function cameraSettled(
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
  pose: CameraPose,
): boolean {
  const p = camera.position;
  const moved =
    Math.abs(p.x - pose.position[0]) +
    Math.abs(p.y - pose.position[1]) +
    Math.abs(p.z - pose.position[2]) +
    Math.abs(lookRef.x - pose.lookAt[0]) +
    Math.abs(lookRef.y - pose.lookAt[1]) +
    Math.abs(lookRef.z - pose.lookAt[2]);
  const fovGap =
    camera instanceof THREE.PerspectiveCamera
      ? Math.abs(camera.fov - pose.fov)
      : 0;
  return moved < 0.01 && fovGap < 0.05;
}

function updateOfficeCamera(params: {
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  targetPose: CameraPose;
  dt: number;
  lightweight: boolean;
  onDemand: boolean;
  invalidate: () => void;
}): void {
  if (params.lightweight) {
    applyCameraPoseImmediate(params.camera, params.lookRef, params.targetPose);
    return;
  }
  dampCameraPose(
    params.camera,
    params.lookRef,
    params.targetPose,
    6.2,
    params.dt,
  );
  // 按需渲染档位只在有变化时出帧：镜头还没落到目标机位就继续要下一帧。
  if (
    params.onDemand &&
    !cameraSettled(params.camera, params.lookRef, params.targetPose)
  ) {
    params.invalidate();
  }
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
      <fog attach="fog" args={[l.fogColor, 14, 34]} />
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

  return (
    <group>
      <BusinessDeskUnit
        slot={props.slot}
        focused={isFocused}
        onInteract={props.onInteract}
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
        />
      ) : null}
    </group>
  );
}

/** 纯办公室 3D 内容层：同时用于主舞台渲染与首页主屏实时 RenderTarget 直播。 */
export function OfficeWorldContent(props: {
  desks: readonly OfficeDeskSlot[];
  lighting: OfficeLightingSpec;
  contributions: Contributions | null;
  enableShadows: boolean;
  animate: boolean;
  focusedTarget?: StoryInteractTarget | null;
  greetingId?: StoryInteractTarget | null;
  ceoHaloActive?: boolean;
  playerPosRef?: MutableRefObject<readonly [number, number]>;
  onInteract?: (target: StoryInteractTarget) => void;
  onFloorClick?: (x: number, z: number) => void;
}) {
  return (
    <group>
      <OfficeLighting
        lighting={props.lighting}
        enableShadows={props.enableShadows}
      />
      <OfficeShell
        lighting={props.lighting}
        onFloorClick={props.onFloorClick}
      />
      <OfficeDecorPlants />
      <ReceptionArea onInteract={props.onInteract} />
      <CoffeeBarUnit animate={props.animate} onInteract={props.onInteract} />
      <OfficeEasterEggs
        contributions={props.contributions}
        onInteract={props.onInteract}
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
        />
      ))}

      {/* 前台客服：子桓数字分身（珊瑚+金色带，聚焦/对话时开启全息光环） */}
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
      />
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
}): CameraPose {
  if (params.stage === 'chat') return computeChatCameraPose(params.aspect);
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

function useYawDrag(
  enabled: boolean,
  walkerRef: MutableRefObject<OfficeWalkerState>,
  invalidate: () => void,
): void {
  const domElement = useThree((state) => state.gl.domElement);
  useEffect(() => {
    if (!enabled) return;
    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      const nextYaw = walkerRef.current.yaw - dx * 0.0045;
      walkerRef.current.yaw = Math.max(-0.95, Math.min(0.95, nextYaw));
      invalidate();
    };
    const onUp = () => {
      dragging = false;
    };
    domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [enabled, domElement, walkerRef, invalidate]);
}

export type StoryOfficeSceneProps = {
  readonly stage: StoryStage;
  readonly desks: readonly OfficeDeskSlot[];
  readonly lighting: OfficeLightingSpec;
  readonly contributions: Contributions | null;
  readonly tier: PerformanceTier;
  readonly lightweight: boolean;
  readonly controlMode: StoryControlMode;
  readonly cameraPreset: CameraPresetId;
  readonly focus: StoryInteractTarget | null;
  readonly isTouch: boolean;
  readonly walkInputRef: MutableRefObject<WalkInput>;
  readonly onInteractTrigger: (target: StoryInteractTarget) => void;
  readonly onNearbyChange: (item: OfficeInteractablePoint | null) => void;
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
  const lookRef = useRef(new THREE.Vector3(0, 1.05, -1.2));
  const mountedRef = useRef(false);
  const lastNearbyIdRef = useRef<StoryInteractTarget | null>(null);

  const [greetingId, setGreetingId] = useState<StoryInteractTarget | null>(
    null,
  );
  const greetingUntilRef = useRef(0);

  const aspect = size.height > 0 ? size.width / size.height : 1.6;
  const freeWalkEnabled =
    props.stage === 'office' && props.controlMode === 'free';

  useYawDrag(freeWalkEnabled, walkerRef, invalidate);

  // 首次挂载直接落到对应 stage 机位（跳过开场或桌面过渡）。
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    const pose = resolveTargetCameraPose({
      stage: props.stage,
      controlMode: props.controlMode,
      preset: props.cameraPreset,
      focus: props.focus,
      desks: props.desks,
      walker: walkerRef.current,
      aspect,
    });
    applyCameraPoseImmediate(camera, lookRef.current, pose);
    invalidate();
  }, [
    props.stage,
    props.controlMode,
    props.cameraPreset,
    props.focus,
    props.desks,
    aspect,
    camera,
    invalidate,
  ]);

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

    if (greetingId && performance.now() > greetingUntilRef.current) {
      setGreetingId(null);
    }

    if (freeWalkEnabled) {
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
    }

    const targetPose = resolveTargetCameraPose({
      stage: props.stage,
      controlMode: props.controlMode,
      preset: props.cameraPreset,
      focus: props.focus,
      desks: props.desks,
      walker: walkerRef.current,
      aspect,
    });

    updateOfficeCamera({
      camera,
      lookRef: lookRef.current,
      targetPose,
      dt,
      lightweight: props.lightweight,
      onDemand,
      invalidate,
    });
  });

  const ceoHaloActive =
    props.stage === 'chat' ||
    props.focus === 'frontdesk' ||
    greetingId === 'frontdesk';

  return (
    <group>
      <OfficeWorldContent
        desks={props.desks}
        lighting={props.lighting}
        contributions={props.contributions}
        enableShadows={props.tier === 'full'}
        animate={props.tier !== 'demand' && !props.lightweight}
        focusedTarget={props.focus}
        greetingId={greetingId}
        ceoHaloActive={ceoHaloActive}
        playerPosRef={playerPosRef}
        onInteract={handleObjectClick}
        onFloorClick={freeWalkEnabled ? handleFloorClick : undefined}
      />
      <WalkTargetMarker target={walkMarker} />
    </group>
  );
}
