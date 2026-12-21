/**
 * 依赖输入：当前阶段 stage、业务工位列表、天色光照、操控模式、移动输入 ref、交互触发与近距回调。
 * 目标输出：可交互的悬浮剖面模型科技办公室 3D 场景（自由模式默认第三人称跟随视角与访客小人、
 *   桌面鼠标与 iPad/手机单指拖动转镜头、俯视全景 360° 轨道视角与三组预设机位、
 *   自由走动 AABB 碰撞与开放边边界夹取、点地自动寻路、员工挥手、前台推近+全息光环、电脑推进），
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
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { WALL_INTERACT_TARGETS, type WallId } from '#/lib/cutaway-walls.ts';
import {
  computeFollowFov,
  computeInputWorldHeading,
  computeOrbitHandoffLimitsInPlace,
  createFollowCameraState,
  dampAngle,
  FOLLOW_CAMERA_BOUNDS,
  FOLLOW_DRAG_PITCH_SENSITIVITY,
  FOLLOW_DRAG_YAW_SENSITIVITY,
  FOLLOW_INITIAL_FACING_YAW,
  type FollowCameraState,
  followStateToCameraPose,
  isOrbitUserDrag,
  type OrbitLimits,
  type OrbitUserDragInput,
  ratchetOrbitLimitsInPlace,
  resetFollowCameraBehind,
  resolveOrbitInteractionChange,
  resolveWalkReferenceYaw,
  shouldAutoAlignFollowYaw,
  shouldStartOrbitPresetTransition,
  stepFollowCameraInPlace,
} from '#/lib/follow-camera.ts';
import type { Contributions } from '#/lib/github-data.ts';
import {
  computeMonitorOverlayRect,
  computeMonitorOverlayStyle,
  computeMonitorRevealProgress,
  computeMonitorScreenGeometry,
  computeProjectsCameraPose,
  type MonitorOverlayRect,
  PROJECTS_MONITOR_SPEC,
  projectMonitorScreenRect,
} from '#/lib/monitor-screen.ts';
import { CLICK_MAX_DISTANCE_PX } from '#/lib/pointer-gesture.ts';
import {
  evaluateArrivalPullback,
  OFFICE_ARRIVAL_PULLBACK_DURATION_S,
  type OfficeEntrySource,
  resolveOfficeInitialCamera,
} from '#/lib/portal-transition.ts';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  buildOfficeBeacons,
  buildOfficeInteractables,
  buildOfficeObstacles,
  type CameraPose,
  type CameraPresetId,
  CEO_POS,
  computeBusinessFocusPose,
  computeChatCameraPose,
  computeOfficePresetPose,
  createInitialWalker,
  findNearestInteractable,
  interactableAnchor3D,
  isCameraPoseSettled,
  type OfficeDeskSlot,
  type OfficeInteractablePoint,
  type OfficeWalkerState,
  ORBIT_MAX_DISTANCE,
  ORBIT_MAX_POLAR,
  ORBIT_MIN_DISTANCE,
  ORBIT_MIN_POLAR,
  resolveOfficeCollision,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryStage,
  stepCameraPose,
  stepOfficeWalker,
  stopOfficeWalker,
  type WalkInput,
  type WalkTarget,
} from '#/lib/story-office-layout.ts';
import type { OfficeLightingSpec } from '#/lib/story-time.ts';
import {
  advancePhaseClock,
  createPhaseClock,
  type PhaseClock,
} from '#/lib/studio-framing.ts';
import { MannequinFigure, PlayerMannequin } from './mannequin.tsx';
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
  attachAtmosphere?: boolean;
}) {
  const l = props.lighting;
  return (
    <>
      {props.attachAtmosphere !== false ? (
        <>
          <color attach="background" args={[l.fogColor]} />
          <fog attach="fog" args={[l.fogColor, 26, 62]} />
        </>
      ) : null}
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
  attachAtmosphere?: boolean;
  compactSky?: boolean;
  enableWallCutaway?: boolean;
  instantCutaway?: boolean;
  onDemand?: boolean;
  animate: boolean;
  showBeacons?: boolean;
  focusedTarget?: StoryInteractTarget | null;
  greetingId?: StoryInteractTarget | null;
  ceoHaloActive?: boolean;
  projectsScreenActive?: boolean;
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
        attachAtmosphere={props.attachAtmosphere}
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
        projectsScreenActive={props.projectsScreenActive}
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
  followState: FollowCameraState;
  aspect: number;
  viewportWidth: number;
}): CameraPose {
  if (params.stage === 'chat') {
    return computeChatCameraPose(params.aspect, params.viewportWidth);
  }
  if (params.stage === 'projects') {
    return computeProjectsCameraPose(params.aspect);
  }
  if (params.controlMode === 'fixed') {
    if (params.focus?.startsWith('business:')) {
      const bizId = params.focus.slice('business:'.length);
      const slot = params.desks.find(
        (d) => d.business?.id === bizId || d.slotId === bizId,
      );
      if (slot) return computeBusinessFocusPose(slot);
    }
    return computeOfficePresetPose(params.preset, params.aspect, params.desks);
  }
  return followStateToCameraPose(params.followState, params.aspect);
}

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

const ORBIT_TOUCHES = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
} as const;

type FollowDragRefs = {
  readonly pendingYawRef: MutableRefObject<number>;
  readonly pendingPitchRef: MutableRefObject<number>;
  readonly draggingRef: MutableRefObject<boolean>;
};

type FollowDragSession = {
  pointerId: number | null;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  movedEnough: boolean;
};

function handleFollowDragMove(
  e: PointerEvent,
  session: FollowDragSession,
  refs: FollowDragRefs,
  invalidate: () => void,
): void {
  if (session.pointerId === null || e.pointerId !== session.pointerId) return;
  if (!session.movedEnough) {
    if (
      Math.hypot(e.clientX - session.startX, e.clientY - session.startY) <=
      CLICK_MAX_DISTANCE_PX
    ) {
      return;
    }
    session.movedEnough = true;
    refs.draggingRef.current = true;
    session.lastX = e.clientX;
    session.lastY = e.clientY;
    invalidate();
    return;
  }
  const dx = e.clientX - session.lastX;
  const dy = e.clientY - session.lastY;
  session.lastX = e.clientX;
  session.lastY = e.clientY;
  if (dx === 0 && dy === 0) return;
  refs.pendingYawRef.current -= dx * FOLLOW_DRAG_YAW_SENSITIVITY;
  refs.pendingPitchRef.current += dy * FOLLOW_DRAG_PITCH_SENSITIVITY;
  invalidate();
}

/**
 * 第三人称跟随模式下的指针拖动转镜头：支持桌面鼠标左键拖动与 iPad/手机单指拖动，
 * 超过 CLICK_MAX_DISTANCE_PX 后开始旋转相机偏航与俯仰，多指触控时取消拖动，松手不误触点击。
 */
function useFollowCameraDrag(
  enabled: boolean,
  invalidate: () => void,
): FollowDragRefs {
  const domElement = useThree((state) => state.gl.domElement);
  const pendingYawRef = useRef(0);
  const pendingPitchRef = useRef(0);
  const draggingRef = useRef(false);

  useEffect(() => {
    const refs: FollowDragRefs = {
      pendingYawRef,
      pendingPitchRef,
      draggingRef,
    };
    if (!enabled) {
      draggingRef.current = false;
      pendingYawRef.current = 0;
      pendingPitchRef.current = 0;
      return;
    }

    const activePointers = new Set<number>();
    const session: FollowDragSession = {
      pointerId: null,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      movedEnough: false,
    };

    const resetDrag = () => {
      session.pointerId = null;
      session.movedEnough = false;
      if (draggingRef.current) {
        draggingRef.current = false;
        invalidate();
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.add(e.pointerId);
      if (activePointers.size > 1) {
        resetDrag();
        return;
      }
      session.pointerId = e.pointerId;
      session.startX = e.clientX;
      session.startY = e.clientY;
      session.lastX = e.clientX;
      session.lastY = e.clientY;
      session.movedEnough = false;
    };

    const onMove = (e: PointerEvent) =>
      handleFollowDragMove(e, session, refs, invalidate);

    const onEnd = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (e.pointerId === session.pointerId) resetDrag();
    };

    domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);

    return () => {
      domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      activePointers.clear();
      draggingRef.current = false;
      pendingYawRef.current = 0;
      pendingPitchRef.current = 0;
    };
  }, [enabled, domElement, invalidate]);

  return { pendingYawRef, pendingPitchRef, draggingRef };
}

const ORBIT_BASE_LIMITS: Readonly<OrbitLimits> = {
  minDistance: ORBIT_MIN_DISTANCE,
  maxDistance: ORBIT_MAX_DISTANCE,
  minPolarAngle: ORBIT_MIN_POLAR,
  maxPolarAngle: ORBIT_MAX_POLAR,
};
const ORBIT_HANDOFF_LIMITS: OrbitLimits = {
  minDistance: ORBIT_MIN_DISTANCE,
  maxDistance: ORBIT_MAX_DISTANCE,
  minPolarAngle: ORBIT_MIN_POLAR,
  maxPolarAngle: ORBIT_MAX_POLAR,
};
const ORBIT_SAVED_CAM_POS = new THREE.Vector3();

function applyOrbitLimits(
  controls: OrbitControlsHandle,
  limits: Readonly<OrbitLimits>,
): void {
  controls.minDistance = limits.minDistance;
  controls.maxDistance = limits.maxDistance;
  controls.minPolarAngle = limits.minPolarAngle;
  controls.maxPolarAngle = limits.maxPolarAngle;
}

type OrbitPointerOrigin = {
  readonly startX: number;
  readonly startY: number;
};

function isOrbitPointerButton(e: PointerEvent): boolean {
  return e.pointerType !== 'mouse' || e.button === 0 || e.button === 1;
}

type ArrivalPullbackState = {
  readonly clock: PhaseClock;
  readonly fromPose: CameraPose;
};

function applyOrbitUserInput(
  input: OrbitUserDragInput,
  transitionTargetRef: MutableRefObject<CameraPose | null>,
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>,
  userOrbitedRef: MutableRefObject<boolean>,
): void {
  const decision = resolveOrbitInteractionChange({
    userDragged: isOrbitUserDrag(input),
    transitioning:
      transitionTargetRef.current !== null ||
      arrivalPullbackRef.current !== null,
  });
  if (decision.cancelTransition) {
    transitionTargetRef.current = null;
    arrivalPullbackRef.current = null;
  }
  if (decision.markUserOrbited) {
    userOrbitedRef.current = true;
  }
}

function checkOrbitPointerMove(
  activePointers: Map<number, OrbitPointerOrigin>,
  e: PointerEvent,
  transitionTargetRef: MutableRefObject<CameraPose | null>,
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>,
  userOrbitedRef: MutableRefObject<boolean>,
): void {
  const origin = activePointers.get(e.pointerId);
  if (!origin) return;
  applyOrbitUserInput(
    {
      startX: origin.startX,
      startY: origin.startY,
      currentX: e.clientX,
      currentY: e.clientY,
      pinch: activePointers.size > 1,
    },
    transitionTargetRef,
    arrivalPullbackRef,
    userOrbitedRef,
  );
}

/**
 * 俯视全景模式下仅依据用户输入判定是否真实拖动或缩放轨道镜头：
 * 按下记录起点，仅在指针相对按下点移动超过 CLICK_MAX_DISTANCE_PX，或发生滚轮缩放、多指捏合时，
 * 取消当前过渡并置位 userOrbitedRef；单纯点击（含阈值内抖动）与上一轮阻尼惯性均不打断过渡。
 */
function useOrbitUserDrag(
  enabled: boolean,
  transitionTargetRef: MutableRefObject<CameraPose | null>,
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>,
  userOrbitedRef: MutableRefObject<boolean>,
): MutableRefObject<Map<number, OrbitPointerOrigin>> {
  const domElement = useThree((state) => state.gl.domElement);
  const activePointersRef = useRef(new Map<number, OrbitPointerOrigin>());

  useEffect(() => {
    const activePointers = activePointersRef.current;
    if (!enabled) {
      activePointers.clear();
      return;
    }

    const onDown = (e: PointerEvent) => {
      if (!isOrbitPointerButton(e)) return;
      activePointers.set(e.pointerId, { startX: e.clientX, startY: e.clientY });
      if (activePointers.size > 1) {
        applyOrbitUserInput(
          { pinch: true },
          transitionTargetRef,
          arrivalPullbackRef,
          userOrbitedRef,
        );
      }
    };

    const onMove = (e: PointerEvent) =>
      checkOrbitPointerMove(
        activePointers,
        e,
        transitionTargetRef,
        arrivalPullbackRef,
        userOrbitedRef,
      );

    const onUp = (e: PointerEvent) => {
      checkOrbitPointerMove(
        activePointers,
        e,
        transitionTargetRef,
        arrivalPullbackRef,
        userOrbitedRef,
      );
      activePointers.delete(e.pointerId);
    };

    const onCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      applyOrbitUserInput(
        { wheel: true },
        transitionTargetRef,
        arrivalPullbackRef,
        userOrbitedRef,
      );
    };

    const onBlur = () => {
      activePointers.clear();
    };

    domElement.addEventListener('pointerdown', onDown, true);
    domElement.addEventListener('wheel', onWheel, {
      passive: true,
      capture: true,
    });
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('blur', onBlur);

    return () => {
      domElement.removeEventListener('pointerdown', onDown, true);
      domElement.removeEventListener('wheel', onWheel, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('blur', onBlur);
      activePointers.clear();
    };
  }, [
    enabled,
    domElement,
    transitionTargetRef,
    arrivalPullbackRef,
    userOrbitedRef,
  ]);

  return activePointersRef;
}

/**
 * 将 OrbitControls 的 target 与限幅同步到当前相机位姿，并清零阻尼残留速度，
 * 避免从第三人称（距离 3.8m）或面板推近切回俯视全景（minDistance 5.5m）时首帧跳变。
 */
function syncOrbitControlsHandoff(
  controls: OrbitControlsHandle | null,
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
): void {
  if (!controls) return;
  controls.target.copy(lookRef);
  computeOrbitHandoffLimitsInPlace(
    camera.position.x,
    camera.position.y,
    camera.position.z,
    lookRef.x,
    lookRef.y,
    lookRef.z,
    ORBIT_BASE_LIMITS,
    ORBIT_HANDOFF_LIMITS,
  );
  applyOrbitLimits(controls, ORBIT_HANDOFF_LIMITS);
  ORBIT_SAVED_CAM_POS.copy(camera.position);
  const prevDamping = controls.enableDamping;
  controls.enableDamping = false;
  try {
    controls.update();
    camera.position.copy(ORBIT_SAVED_CAM_POS);
    camera.lookAt(lookRef);
  } finally {
    controls.enableDamping = prevDamping;
  }
}

function ratchetOrbitControlsLimits(
  controls: OrbitControlsHandle,
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
): void {
  const dx = camera.position.x - lookRef.x;
  const dy = camera.position.y - lookRef.y;
  const dz = camera.position.z - lookRef.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist <= 1e-6) return;
  const polar = Math.acos(Math.max(-1, Math.min(1, dy / dist)));
  ORBIT_HANDOFF_LIMITS.minDistance = controls.minDistance;
  ORBIT_HANDOFF_LIMITS.maxDistance = controls.maxDistance;
  ORBIT_HANDOFF_LIMITS.minPolarAngle = controls.minPolarAngle;
  ORBIT_HANDOFF_LIMITS.maxPolarAngle = controls.maxPolarAngle;
  ratchetOrbitLimitsInPlace(
    dist,
    polar,
    ORBIT_BASE_LIMITS,
    ORBIT_HANDOFF_LIMITS,
  );
  applyOrbitLimits(controls, ORBIT_HANDOFF_LIMITS);
}

function applyFollowCameraToThree(
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
  controls: OrbitControlsHandle | null,
  state: FollowCameraState,
  targetFov: number,
  instant: boolean,
  dt: number,
): boolean {
  camera.position.set(state.camX, state.camY, state.camZ);
  lookRef.set(state.lookX, state.lookY, state.lookZ);
  camera.lookAt(lookRef);
  // 保持 OrbitControls 的 target 与第三人称注视点一致，切回俯视时不以旧 target 重算视角。
  if (controls) controls.target.copy(lookRef);
  if (!(camera instanceof THREE.PerspectiveCamera)) return false;
  const diff = Math.abs(camera.fov - targetFov);
  if (diff <= 0.03) return false;
  if (instant) {
    camera.fov = targetFov;
  } else {
    const alpha = 1 - Math.exp(-8 * Math.max(0, dt));
    const nextFov = camera.fov + (targetFov - camera.fov) * alpha;
    camera.fov = Math.abs(nextFov - targetFov) <= 0.05 ? targetFov : nextFov;
  }
  camera.updateProjectionMatrix();
  return Math.abs(camera.fov - targetFov) > 0.03;
}

/**
 * 过渡每帧及落定瞬间统一按当前相机位姿包络轨道限幅并清零阻尼残留，
 * 既让常规远景落定后自然回到 ORBIT_BASE_LIMITS，也防止近景预设或业务工位推近
 * （距离小于 ORBIT_MIN_DISTANCE）在落定瞬间被 OrbitControls.update() 弹回。
 */
function syncTransitionOrbitControls(
  controls: OrbitControlsHandle | null,
  camera: THREE.Camera,
  lookRef: THREE.Vector3,
): void {
  syncOrbitControlsHandoff(controls, camera, lookRef);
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
    if (params.controls) {
      params.lookRef.copy(params.controls.target);
      ratchetOrbitControlsLimits(
        params.controls,
        params.camera,
        params.lookRef,
      );
    }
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
  syncTransitionOrbitControls(params.controls, params.camera, params.lookRef);
  if (settled) params.transitionTargetRef.current = null;
}

const WORLD_TAG_PROJ = new THREE.Vector3();
const MONITOR_GEOM = computeMonitorScreenGeometry(PROJECTS_MONITOR_SPEC);
const MONITOR_PROJ_VEC = new THREE.Vector3();
const MONITOR_CAM_FWD = new THREE.Vector3();
const MONITOR_CORNER_DELTA = new THREE.Vector3();
const MONITOR_PROJ_SCRATCH = [
  { ndcX: 0, ndcY: 0, ndcZ: 0, inFront: true },
  { ndcX: 0, ndcY: 0, ndcZ: 0, inFront: true },
  { ndcX: 0, ndcY: 0, ndcZ: 0, inFront: true },
  { ndcX: 0, ndcY: 0, ndcZ: 0, inFront: true },
];

type MonitorDomCache = {
  node: HTMLElement | null;
  signature: string;
  interactive: boolean | null;
};

function projectMonitorCorners(camera: THREE.Camera): void {
  camera.updateMatrixWorld();
  camera.getWorldDirection(MONITOR_CAM_FWD);
  for (let i = 0; i < 4; i++) {
    const corner = MONITOR_GEOM.corners[i];
    const slot = MONITOR_PROJ_SCRATCH[i];
    if (!corner || !slot) continue;
    MONITOR_CORNER_DELTA.set(
      corner[0] - camera.position.x,
      corner[1] - camera.position.y,
      corner[2] - camera.position.z,
    );
    slot.inFront = MONITOR_CORNER_DELTA.dot(MONITOR_CAM_FWD) > 0.05;
    MONITOR_PROJ_VEC.set(corner[0], corner[1], corner[2]).project(camera);
    slot.ndcX = MONITOR_PROJ_VEC.x;
    slot.ndcY = MONITOR_PROJ_VEC.y;
    slot.ndcZ = MONITOR_PROJ_VEC.z;
  }
}

function applyMonitorStyleToDom(
  node: HTMLElement,
  style: ReturnType<typeof computeMonitorOverlayStyle>,
  cache: MonitorDomCache,
  onInteractiveChange?: (interactive: boolean) => void,
): void {
  const interactive = style.visible && style.interactive;
  const opacityStr = style.opacity.toFixed(3);
  const pointerStr = interactive ? 'auto' : 'none';
  const croppedStr = style.croppedX ? 'true' : 'false';
  const readyStr = style.visible ? 'true' : 'false';
  const signature = `${style.left}|${style.top}|${style.width}|${style.height}|${opacityStr}|${style.transform}|${pointerStr}|${croppedStr}|${readyStr}`;
  const interactiveChanged =
    cache.node !== node || cache.interactive !== interactive;
  if (cache.node === node && cache.signature === signature) {
    if (interactiveChanged) {
      cache.interactive = interactive;
      onInteractiveChange?.(interactive);
    }
    return;
  }

  cache.node = node;
  cache.signature = signature;
  cache.interactive = interactive;
  node.style.left = `${style.left}px`;
  node.style.top = `${style.top}px`;
  node.style.width = `${style.width}px`;
  node.style.height = `${style.height}px`;
  node.style.opacity = opacityStr;
  node.style.transform = style.transform;
  node.style.pointerEvents = pointerStr;
  node.dataset.monitorReady = readyStr;
  node.dataset.croppedX = croppedStr;
  if (interactiveChanged) {
    onInteractiveChange?.(interactive);
  }
}

function syncProjectsMonitorDom(params: {
  active: boolean;
  node: HTMLElement | null;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  targetPose: CameraPose;
  targetRect: MonitorOverlayRect;
  viewportWidth: number;
  viewportHeight: number;
  instant: boolean;
  cache: MonitorDomCache;
  onInteractiveChange?: (interactive: boolean) => void;
}): void {
  const { node, cache } = params;
  if (!params.active || !node) {
    if (cache.interactive) {
      params.onInteractiveChange?.(false);
    }
    cache.node = null;
    cache.signature = '';
    cache.interactive = null;
    return;
  }

  projectMonitorCorners(params.camera);
  const currentRect = computeMonitorOverlayRect(
    MONITOR_PROJ_SCRATCH,
    params.viewportWidth,
    params.viewportHeight,
  );
  const currentPose: CameraPose = {
    position: [
      params.camera.position.x,
      params.camera.position.y,
      params.camera.position.z,
    ],
    lookAt: [params.lookRef.x, params.lookRef.y, params.lookRef.z],
    fov:
      params.camera instanceof THREE.PerspectiveCamera
        ? params.camera.fov
        : params.targetPose.fov,
  };
  const settled =
    params.instant || isCameraPoseSettled(currentPose, params.targetPose);
  const revealProgress = computeMonitorRevealProgress(
    currentPose,
    params.targetPose,
    params.instant,
  );
  const style = computeMonitorOverlayStyle({
    currentRect,
    targetRect: params.targetRect,
    revealProgress,
    settled,
  });
  applyMonitorStyleToDom(node, style, cache, params.onInteractiveChange);
}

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
  readonly active?: boolean;
  readonly entrySource?: OfficeEntrySource;
  readonly rootRef?: MutableRefObject<THREE.Group | null>;
  readonly attachAtmosphere?: boolean;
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
  readonly projectsScreenRef?: MutableRefObject<HTMLElement | null>;
  readonly onProjectsMonitorInteractiveChange?: (interactive: boolean) => void;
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
  playerPosRef: MutableRefObject<[number, number]>;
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
  params.playerPosRef.current[0] = walker.x;
  params.playerPosRef.current[1] = walker.z;
  syncNearbyInteractable(
    walker,
    params.interactables,
    params.lastNearbyIdRef,
    params.onNearbyChange,
  );
  const moving = walker.speed > 0.05 || Boolean(walkTargetRef.current);
  if (params.onDemand && moving) params.invalidate();
}

function updatePlayerFacingYaw(
  walker: OfficeWalkerState,
  facingYawRef: MutableRefObject<number>,
  inputHeading: number | null,
  dt: number,
): void {
  if (walker.speed <= 0.15) return;
  const targetFacing = inputHeading ?? Math.atan2(walker.vx, walker.vz);
  facingYawRef.current = dampAngle(facingYawRef.current, targetFacing, 12, dt);
}

function stepFollowTransition(params: {
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  dt: number;
  instant: boolean;
  onDemand: boolean;
  invalidate: () => void;
}): boolean {
  const targetPose = params.transitionTargetRef.current;
  if (!targetPose) return false;
  const settled = updateOfficeCamera({
    camera: params.camera,
    lookRef: params.lookRef,
    targetPose,
    dt: params.dt,
    instant: params.instant,
    onDemand: params.onDemand,
    invalidate: params.invalidate,
  });
  if (params.controls) params.controls.target.copy(params.lookRef);
  if (settled) params.transitionTargetRef.current = null;
  return true;
}

function stepFollowCameraFrame(params: {
  walker: OfficeWalkerState;
  facingYawRef: MutableRefObject<number>;
  followState: FollowCameraState;
  followDrag: FollowDragRefs;
  inputHeading: number | null;
  allowAutoAlign: boolean;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  aspect: number;
  dt: number;
  instant: boolean;
  onDemand: boolean;
  invalidate: () => void;
}): void {
  const { walker, followDrag } = params;
  const manualYaw = followDrag.pendingYawRef.current;
  const manualPitch = followDrag.pendingPitchRef.current;
  followDrag.pendingYawRef.current = 0;
  followDrag.pendingPitchRef.current = 0;
  const dragging = followDrag.draggingRef.current;

  updatePlayerFacingYaw(
    walker,
    params.facingYawRef,
    params.inputHeading,
    params.dt,
  );

  const userInteracting =
    walker.speed > 0.08 || dragging || manualYaw !== 0 || manualPitch !== 0;
  if (userInteracting) params.transitionTargetRef.current = null;

  if (stepFollowTransition(params)) return;

  const alignHeading = params.inputHeading ?? params.facingYawRef.current;
  const followSettled = stepFollowCameraInPlace(
    params.followState,
    walker.x,
    walker.z,
    alignHeading,
    walker.speed,
    params.dt,
    manualYaw,
    manualPitch,
    dragging,
    params.instant,
    FOLLOW_CAMERA_BOUNDS,
    params.allowAutoAlign,
  );
  const fovMoving = applyFollowCameraToThree(
    params.camera,
    params.lookRef,
    params.controls,
    params.followState,
    computeFollowFov(params.aspect),
    params.instant,
    params.dt,
  );
  if (params.onDemand && (!followSettled || fovMoving)) {
    params.invalidate();
  }
}

function isEnteringFollowMode(
  mounted: boolean,
  stage: StoryStage,
  mode: StoryControlMode,
  prevStage: StoryStage,
  prevMode: StoryControlMode,
): boolean {
  if (stage !== 'office' || mode !== 'free') return false;
  return !mounted || prevStage !== 'office' || prevMode !== 'free';
}

type CameraViewDiff = {
  readonly stageChanged: boolean;
  readonly controlModeChanged: boolean;
  readonly presetChanged: boolean;
  readonly focusChanged: boolean;
  readonly anyChanged: boolean;
};

function diffCameraViewState(
  stage: StoryStage,
  mode: StoryControlMode,
  preset: CameraPresetId,
  focus: StoryInteractTarget | null,
  prevStage: StoryStage,
  prevMode: StoryControlMode,
  prevPreset: CameraPresetId,
  prevFocus: StoryInteractTarget | null,
): CameraViewDiff {
  const stageChanged = prevStage !== stage;
  const controlModeChanged = prevMode !== mode;
  const presetChanged = prevPreset !== preset;
  const focusChanged = prevFocus !== focus;
  return {
    stageChanged,
    controlModeChanged,
    presetChanged,
    focusChanged,
    anyChanged:
      stageChanged || controlModeChanged || presetChanged || focusChanged,
  };
}

function shouldSkipCameraTransition(
  freeWalkEnabled: boolean,
  orbitEnabled: boolean,
  userOrbited: boolean,
  viewDiff: CameraViewDiff,
): boolean {
  if (freeWalkEnabled && !viewDiff.anyChanged) return true;
  if (!orbitEnabled) return false;
  return !shouldStartOrbitPresetTransition({
    userOrbited,
    stageChanged: viewDiff.stageChanged,
    controlModeChanged: viewDiff.controlModeChanged,
    presetChanged: viewDiff.presetChanged,
    focusChanged: viewDiff.focusChanged,
  });
}

function stepArrivalPullbackFrame(params: {
  pullbackRef: MutableRefObject<ArrivalPullbackState | null>;
  targetPose: CameraPose;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  orbitEnabled: boolean;
  onDemand: boolean;
  invalidate: () => void;
}): boolean {
  const pullback = params.pullbackRef.current;
  if (!pullback) return false;
  const raw = advancePhaseClock(
    pullback.clock,
    performance.now() / 1000,
    OFFICE_ARRIVAL_PULLBACK_DURATION_S,
  );
  const { pose, done } = evaluateArrivalPullback(
    pullback.fromPose,
    params.targetPose,
    raw,
  );
  applyCameraPoseImmediate(params.camera, params.lookRef, pose);
  if (params.orbitEnabled) {
    syncTransitionOrbitControls(params.controls, params.camera, params.lookRef);
  } else if (params.controls) {
    params.controls.target.copy(params.lookRef);
  }
  if (done) {
    params.pullbackRef.current = null;
  } else if (params.onDemand) {
    params.invalidate();
  }
  return true;
}

function isFollowUserInteracting(
  walkerSpeed: number,
  hasWalkTarget: boolean,
  followDrag: FollowDragRefs,
): boolean {
  return (
    walkerSpeed > 0.08 ||
    hasWalkTarget ||
    followDrag.draggingRef.current ||
    followDrag.pendingYawRef.current !== 0 ||
    followDrag.pendingPitchRef.current !== 0
  );
}

function resetInactiveOfficeCameraRefs(params: {
  mountedRef: MutableRefObject<boolean>;
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  orbitPointersRef: MutableRefObject<Map<number, OrbitPointerOrigin>>;
  userOrbitedRef: MutableRefObject<boolean>;
  walker: OfficeWalkerState;
  walkTargetRef: MutableRefObject<WalkTarget | null>;
  prevWalkInputRef: MutableRefObject<{ x: number; z: number }>;
}): void {
  params.mountedRef.current = false;
  params.arrivalPullbackRef.current = null;
  params.transitionTargetRef.current = null;
  params.orbitPointersRef.current.clear();
  params.userOrbitedRef.current = false;
  stopOfficeWalker(params.walker);
  params.walkTargetRef.current = null;
  params.prevWalkInputRef.current.x = 0;
  params.prevWalkInputRef.current.z = 0;
}

function applyInitialOfficeCamera(params: {
  entrySource: OfficeEntrySource;
  stage: StoryStage;
  targetPose: CameraPose;
  lightweight: boolean;
  reducedMotion: boolean;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>;
  userOrbitedRef: MutableRefObject<boolean>;
  mountedRef: MutableRefObject<boolean>;
  invalidate: () => void;
}): void {
  params.mountedRef.current = true;
  params.userOrbitedRef.current = false;
  const plan = resolveOfficeInitialCamera({
    entrySource: params.entrySource,
    stage: params.stage,
    targetPose: params.targetPose,
    lightweight: params.lightweight,
    reducedMotion: params.reducedMotion,
  });
  applyCameraPoseImmediate(params.camera, params.lookRef, plan.startPose);
  syncOrbitControlsHandoff(params.controls, params.camera, params.lookRef);
  params.transitionTargetRef.current = null;
  params.arrivalPullbackRef.current = plan.animatePullback
    ? { clock: createPhaseClock(), fromPose: plan.startPose }
    : null;
  params.invalidate();
}

function applySubsequentOfficeCamera(params: {
  viewDiff: CameraViewDiff;
  targetPose: CameraPose;
  freeWalkEnabled: boolean;
  orbitEnabled: boolean;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>;
  orbitPointersRef: MutableRefObject<Map<number, OrbitPointerOrigin>>;
  userOrbitedRef: MutableRefObject<boolean>;
  invalidate: () => void;
}): void {
  if (params.viewDiff.anyChanged) {
    params.arrivalPullbackRef.current = null;
    params.orbitPointersRef.current.clear();
    params.userOrbitedRef.current = false;
  } else if (params.arrivalPullbackRef.current) {
    params.invalidate();
    return;
  }

  if (
    shouldSkipCameraTransition(
      params.freeWalkEnabled,
      params.orbitEnabled,
      params.userOrbitedRef.current,
      params.viewDiff,
    )
  ) {
    params.invalidate();
    return;
  }

  if (params.orbitEnabled) {
    syncOrbitControlsHandoff(params.controls, params.camera, params.lookRef);
  }
  params.transitionTargetRef.current = params.targetPose;
  params.invalidate();
}

function stepFreeWalkAndCamera(params: {
  walker: OfficeWalkerState;
  walkInput: WalkInput;
  facingYawRef: MutableRefObject<number>;
  followState: FollowCameraState;
  followDrag: FollowDragRefs;
  walkRefYawRef: MutableRefObject<number>;
  prevWalkInputRef: MutableRefObject<{ x: number; z: number }>;
  walkTargetRef: MutableRefObject<WalkTarget | null>;
  playerPosRef: MutableRefObject<[number, number]>;
  lastNearbyIdRef: MutableRefObject<StoryInteractTarget | null>;
  obstacles: ReturnType<typeof buildOfficeObstacles>;
  interactables: readonly OfficeInteractablePoint[];
  arrivalPullbackRef: MutableRefObject<ArrivalPullbackState | null>;
  transitionTargetRef: MutableRefObject<CameraPose | null>;
  targetPose: CameraPose;
  camera: THREE.Camera;
  lookRef: THREE.Vector3;
  controls: OrbitControlsHandle | null;
  aspect: number;
  dt: number;
  instant: boolean;
  onDemand: boolean;
  onClearMarker: () => void;
  onArriveInteract: (target: StoryInteractTarget) => void;
  onNearbyChange: (item: OfficeInteractablePoint | null) => void;
  invalidate: () => void;
}): void {
  const hasWalkTarget = Boolean(params.walkTargetRef.current);
  const allowAutoAlign = shouldAutoAlignFollowYaw(
    params.walkInput.moveX,
    params.walkInput.moveZ,
    hasWalkTarget,
  );
  const manualCameraControl =
    params.followDrag.draggingRef.current ||
    params.followDrag.pendingYawRef.current !== 0;
  const moveRefYaw = resolveWalkReferenceYaw(
    params.walkRefYawRef.current,
    params.followState.yaw,
    params.walkInput.moveX,
    params.walkInput.moveZ,
    params.prevWalkInputRef.current.x,
    params.prevWalkInputRef.current.z,
    manualCameraControl,
    allowAutoAlign,
  );
  params.walkRefYawRef.current = moveRefYaw;
  params.prevWalkInputRef.current.x = params.walkInput.moveX;
  params.prevWalkInputRef.current.z = params.walkInput.moveZ;
  params.walker.yaw = moveRefYaw;
  const inputHeading = computeInputWorldHeading(
    params.walkInput.moveX,
    params.walkInput.moveZ,
    moveRefYaw,
  );
  advanceFreeWalkFrame({
    walker: params.walker,
    input: params.walkInput,
    walkTargetRef: params.walkTargetRef,
    playerPosRef: params.playerPosRef,
    lastNearbyIdRef: params.lastNearbyIdRef,
    obstacles: params.obstacles,
    interactables: params.interactables,
    dt: params.dt,
    onDemand: params.onDemand,
    onClearMarker: params.onClearMarker,
    onArriveInteract: params.onArriveInteract,
    onNearbyChange: params.onNearbyChange,
    invalidate: params.invalidate,
  });
  if (
    isFollowUserInteracting(
      params.walker.speed,
      hasWalkTarget,
      params.followDrag,
    )
  ) {
    params.arrivalPullbackRef.current = null;
  }
  const pulled = stepArrivalPullbackFrame({
    pullbackRef: params.arrivalPullbackRef,
    targetPose: params.targetPose,
    camera: params.camera,
    lookRef: params.lookRef,
    controls: params.controls,
    orbitEnabled: false,
    onDemand: params.onDemand,
    invalidate: params.invalidate,
  });
  if (pulled) return;
  stepFollowCameraFrame({
    walker: params.walker,
    facingYawRef: params.facingYawRef,
    followState: params.followState,
    followDrag: params.followDrag,
    inputHeading,
    allowAutoAlign,
    camera: params.camera,
    lookRef: params.lookRef,
    controls: params.controls,
    transitionTargetRef: params.transitionTargetRef,
    aspect: params.aspect,
    dt: params.dt,
    instant: params.instant,
    onDemand: params.onDemand,
    invalidate: params.invalidate,
  });
}

function resolveOfficeQualityFlags(props: StoryOfficeSceneProps) {
  return {
    animateScene:
      props.tier !== 'demand' && !props.lightweight && !props.reducedMotion,
    onDemandMode: props.tier === 'demand' || props.lightweight,
    compactSky: props.tier !== 'full' || props.lightweight,
  };
}

function resolveOfficeInteractionFlags(
  isActive: boolean,
  freeWalkEnabled: boolean,
  props: StoryOfficeSceneProps,
  greetingId: StoryInteractTarget | null,
  walkMarker: WalkTarget | null,
  handleObjectClick: (target: StoryInteractTarget) => void,
  handleHoverTarget: (target: StoryInteractTarget | null) => void,
  handleFloorClick: (x: number, z: number) => void,
) {
  const isOfficeStage = isActive && props.stage === 'office';
  const ceoActive =
    props.stage === 'chat' ||
    props.focus === 'frontdesk' ||
    greetingId === 'frontdesk';
  return {
    ceoHaloActive: isActive && ceoActive,
    showBeacons: isOfficeStage,
    focusedTarget: isActive ? props.focus : null,
    activeGreetingId: isActive ? greetingId : null,
    projectsScreenActive: isActive && props.stage === 'projects',
    interactHandler: isActive ? handleObjectClick : undefined,
    hoverHandler: isOfficeStage ? handleHoverTarget : undefined,
    floorHandler: freeWalkEnabled ? handleFloorClick : undefined,
    activeWalkMarker: isActive ? walkMarker : null,
  };
}

export function StoryOfficeScene(props: StoryOfficeSceneProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const isActive = props.active ?? true;
  const entrySource: OfficeEntrySource = props.entrySource ?? 'direct';

  const obstacles = useMemo(
    () => buildOfficeObstacles(props.desks),
    [props.desks],
  );
  const interactables = useMemo(
    () => buildOfficeInteractables(props.desks),
    [props.desks],
  );

  const walkerRef = useRef<OfficeWalkerState>(createInitialWalker());
  const facingYawRef = useRef<number>(FOLLOW_INITIAL_FACING_YAW);
  const followStateRef = useRef<FollowCameraState>(
    createFollowCameraState(
      walkerRef.current.x,
      walkerRef.current.z,
      FOLLOW_INITIAL_FACING_YAW,
    ),
  );
  const walkRefYawRef = useRef<number>(followStateRef.current.yaw);
  const prevWalkInputRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const playerPosRef = useRef<[number, number]>([
    walkerRef.current.x,
    walkerRef.current.z,
  ]);
  const walkTargetRef = useRef<WalkTarget | null>(null);
  const [walkMarker, setWalkMarker] = useState<WalkTarget | null>(null);
  const lookRef = useRef(new THREE.Vector3(0, 0.9, -0.35));
  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const transitionTargetRef = useRef<CameraPose | null>(null);
  const arrivalPullbackRef = useRef<ArrivalPullbackState | null>(null);
  const userOrbitedRef = useRef(false);
  const prevStageRef = useRef<StoryStage>(props.stage);
  const prevControlModeRef = useRef<StoryControlMode>(props.controlMode);
  const prevPresetRef = useRef<CameraPresetId>(props.cameraPreset);
  const prevFocusRef = useRef<StoryInteractTarget | null>(props.focus);
  const mountedRef = useRef(false);
  const lastNearbyIdRef = useRef<StoryInteractTarget | null>(null);
  const hoveredIdRef = useRef<StoryInteractTarget | null>(null);
  const monitorDomCacheRef = useRef<MonitorDomCache>({
    node: null,
    signature: '',
    interactive: null,
  });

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
  const projectsTargetPose = useMemo(
    () => computeProjectsCameraPose(aspect),
    [aspect],
  );
  const projectsTargetRect = useMemo(
    () => projectMonitorScreenRect(projectsTargetPose, size.width, size.height),
    [projectsTargetPose, size.width, size.height],
  );
  const freeWalkEnabled =
    isActive && props.stage === 'office' && props.controlMode === 'free';
  const orbitEnabled =
    isActive && props.stage === 'office' && props.controlMode === 'fixed';
  const instantCamera = props.lightweight || Boolean(props.reducedMotion);

  const followDrag = useFollowCameraDrag(freeWalkEnabled, invalidate);
  const orbitPointersRef = useOrbitUserDrag(
    orbitEnabled,
    transitionTargetRef,
    arrivalPullbackRef,
    userOrbitedRef,
  );

  // 同步初始化与切换办公室机位：必须在 useLayoutEffect 中早于首帧绘制与 OrbitControls 更新执行，
  // 防止穿屏抵达或直达 /office/floor 时首帧闪出上一场景的旧相机位姿（例如手机端咖啡桌近景）。
  useLayoutEffect(() => {
    if (!isActive) {
      resetInactiveOfficeCameraRefs({
        mountedRef,
        arrivalPullbackRef,
        transitionTargetRef,
        orbitPointersRef,
        userOrbitedRef,
        walker: walkerRef.current,
        walkTargetRef,
        prevWalkInputRef,
      });
      return;
    }

    const prevStage = prevStageRef.current;
    const prevMode = prevControlModeRef.current;
    const prevPreset = prevPresetRef.current;
    const prevFocus = prevFocusRef.current;

    if (
      isEnteringFollowMode(
        mountedRef.current,
        props.stage,
        props.controlMode,
        prevStage,
        prevMode,
      )
    ) {
      stopOfficeWalker(walkerRef.current);
      walkTargetRef.current = null;
      resetFollowCameraBehind(
        followStateRef.current,
        walkerRef.current.x,
        walkerRef.current.z,
        facingYawRef.current,
      );
      walkRefYawRef.current = followStateRef.current.yaw;
      prevWalkInputRef.current.x = 0;
      prevWalkInputRef.current.z = 0;
    }

    const targetPose = resolveTargetCameraPose({
      stage: props.stage,
      controlMode: props.controlMode,
      preset: props.cameraPreset,
      focus: props.focus,
      desks: props.desks,
      followState: followStateRef.current,
      aspect,
      viewportWidth: size.width,
    });

    const viewDiff = diffCameraViewState(
      props.stage,
      props.controlMode,
      props.cameraPreset,
      props.focus,
      prevStage,
      prevMode,
      prevPreset,
      prevFocus,
    );
    prevStageRef.current = props.stage;
    prevControlModeRef.current = props.controlMode;
    prevPresetRef.current = props.cameraPreset;
    prevFocusRef.current = props.focus;

    if (!mountedRef.current) {
      applyInitialOfficeCamera({
        entrySource,
        stage: props.stage,
        targetPose,
        lightweight: props.lightweight,
        reducedMotion: Boolean(props.reducedMotion),
        camera,
        lookRef: lookRef.current,
        controls: controlsRef.current,
        transitionTargetRef,
        arrivalPullbackRef,
        userOrbitedRef,
        mountedRef,
        invalidate,
      });
      return;
    }

    applySubsequentOfficeCamera({
      viewDiff,
      targetPose,
      freeWalkEnabled,
      orbitEnabled,
      camera,
      lookRef: lookRef.current,
      controls: controlsRef.current,
      transitionTargetRef,
      arrivalPullbackRef,
      orbitPointersRef,
      userOrbitedRef,
      invalidate,
    });
  }, [
    isActive,
    entrySource,
    props.stage,
    props.controlMode,
    props.cameraPreset,
    props.focus,
    props.desks,
    props.lightweight,
    props.reducedMotion,
    aspect,
    size.width,
    freeWalkEnabled,
    orbitEnabled,
    camera,
    orbitPointersRef,
    invalidate,
  ]);

  // OrbitControls 启用瞬间（如 free -> fixed）同步目标与交接限幅，早于 OrbitControls 内部 priority=-1 useFrame 执行。
  useLayoutEffect(() => {
    if (!orbitEnabled) {
      orbitPointersRef.current.clear();
      userOrbitedRef.current = false;
      return;
    }
    syncOrbitControlsHandoff(controlsRef.current, camera, lookRef.current);
  }, [orbitEnabled, camera, orbitPointersRef]);

  const handleOrbitChange = useCallback(() => {
    const controls = controlsRef.current;
    if (controls) {
      lookRef.current.copy(controls.target);
    }
  }, []);

  // 离开 office 或切到 fixed 时清空自动寻路目标、残留步行速度与近距提示。
  useEffect(() => {
    if (!freeWalkEnabled) {
      stopOfficeWalker(walkerRef.current);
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

  const syncFrameOverlays = () => {
    projectWorldTagToDom(
      props.stage === 'office',
      hoveredIdRef.current ?? lastNearbyIdRef.current,
      props.desks,
      camera,
      props.worldTagAnchorRef?.current ?? null,
    );
    syncProjectsMonitorDom({
      active: props.stage === 'projects',
      node: props.projectsScreenRef?.current ?? null,
      camera,
      lookRef: lookRef.current,
      targetPose: projectsTargetPose,
      targetRect: projectsTargetRect,
      viewportWidth: size.width,
      viewportHeight: size.height,
      instant: instantCamera,
      cache: monitorDomCacheRef.current,
      onInteractiveChange: props.onProjectsMonitorInteractiveChange,
    });
  };

  useFrame((_, delta) => {
    if (!isActive) return;
    const dt = Math.min(delta, 0.05);
    const onDemand = props.tier === 'demand' || props.lightweight;
    const controls = controlsRef.current;

    if (greetingId && performance.now() > greetingUntilRef.current) {
      setGreetingId(null);
    }

    const resolveLiveTargetPose = () =>
      resolveTargetCameraPose({
        stage: props.stage,
        controlMode: props.controlMode,
        preset: props.cameraPreset,
        focus: props.focus,
        desks: props.desks,
        followState: followStateRef.current,
        aspect,
        viewportWidth: size.width,
      });

    if (freeWalkEnabled) {
      stepFreeWalkAndCamera({
        walker: walkerRef.current,
        walkInput: props.walkInputRef.current,
        facingYawRef,
        followState: followStateRef.current,
        followDrag,
        walkRefYawRef,
        prevWalkInputRef,
        walkTargetRef,
        playerPosRef,
        lastNearbyIdRef,
        obstacles,
        interactables,
        arrivalPullbackRef,
        transitionTargetRef,
        targetPose: resolveLiveTargetPose(),
        camera,
        lookRef: lookRef.current,
        controls,
        aspect,
        dt,
        instant: instantCamera,
        onDemand,
        onClearMarker: clearWalkMarker,
        onArriveInteract: fireInteraction,
        onNearbyChange: props.onNearbyChange,
        invalidate,
      });
    } else if (
      !stepArrivalPullbackFrame({
        pullbackRef: arrivalPullbackRef,
        targetPose: resolveLiveTargetPose(),
        camera,
        lookRef: lookRef.current,
        controls,
        orbitEnabled,
        onDemand,
        invalidate,
      })
    ) {
      stepOfficeCameraFrame({
        stage: props.stage,
        camera,
        lookRef: lookRef.current,
        controls,
        transitionTargetRef,
        fixedStagePose: resolveLiveTargetPose,
        dt,
        instant: instantCamera,
        onDemand,
        invalidate,
      });
    }

    syncFrameOverlays();
  });

  const qualityFlags = resolveOfficeQualityFlags(props);
  const flags = resolveOfficeInteractionFlags(
    isActive,
    freeWalkEnabled,
    props,
    greetingId,
    walkMarker,
    handleObjectClick,
    handleHoverTarget,
    handleFloorClick,
  );

  return (
    <>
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
        onChange={handleOrbitChange}
      />
      <group ref={props.rootRef} visible={isActive}>
        <OfficeWorldContent
          desks={props.desks}
          lighting={props.lighting}
          contributions={props.contributions}
          enableShadows={props.tier === 'full'}
          attachAtmosphere={props.attachAtmosphere}
          compactSky={qualityFlags.compactSky}
          enableWallCutaway={isActive}
          instantCutaway={instantCamera}
          onDemand={qualityFlags.onDemandMode}
          showBeacons={flags.showBeacons}
          animate={qualityFlags.animateScene}
          focusedTarget={flags.focusedTarget}
          greetingId={flags.activeGreetingId}
          ceoHaloActive={flags.ceoHaloActive}
          projectsScreenActive={flags.projectsScreenActive}
          playerPosRef={playerPosRef}
          onWallHiddenChange={handleWallHiddenChange}
          onInteract={flags.interactHandler}
          onHoverTarget={flags.hoverHandler}
          onFloorClick={flags.floorHandler}
        />
        <PlayerMannequin
          walkerRef={walkerRef}
          facingYawRef={facingYawRef}
          animate={qualityFlags.animateScene}
          visible={freeWalkEnabled}
        />
        <WalkTargetMarker target={flags.activeWalkMarker} />
      </group>
    </>
  );
}
