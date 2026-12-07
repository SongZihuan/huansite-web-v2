/**
 * 依赖输入：当前阶段 phase、性能档位 tier、是否处于按需模式、阶段回调与门户进度 ref。
 * 目标输出：驱动第一幕暗场推镜、第二幕工位交互与第三幕钻屏推进的完整工作室场景。
 * 任务边界：不渲染代码世界或 HTML 覆盖层，仅在 intro / studio / portal 阶段挂载。
 */
import { useFrame, useThree } from '@react-three/fiber';
import {
  type MutableRefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  advancePhaseClock,
  createPhaseClock,
  easeInOutCubic,
  easeOutCubic,
  INTRO_DURATION_S,
  type PhaseClock,
  PORTAL_DURATION_S,
  type WorldPhase,
} from '#/lib/world-physics.ts';
import { createCodeScreenTexture } from './screen-texture.ts';
import { StudioProps } from './studio-props.tsx';

const INTRO_START_POS = new THREE.Vector3(-1.95, 1.15, 2.75);
const INTRO_START_LOOK = new THREE.Vector3(0.08, 0.42, -0.32);
const STUDIO_POS = new THREE.Vector3(0.0, 0.82, 1.96);
const STUDIO_LOOK = new THREE.Vector3(0.0, 0.44, -0.28);
const PORTAL_END_POS = new THREE.Vector3(0.0, 0.56, -0.26);
const PORTAL_LOOK = new THREE.Vector3(0.0, 0.56, -1.8);

const DUST_COUNT = 54;

function LampDustMotes(props: { visible: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      const a = Math.sin(i * 43.17) * 43758.5453;
      const b = Math.sin(i * 97.31) * 43758.5453;
      const c = Math.sin(i * 19.73) * 43758.5453;
      positions[i * 3] = -1.2 + (a - Math.floor(a)) * 2.5;
      positions[i * 3 + 1] = 0.08 + (b - Math.floor(b)) * 1.1;
      positions[i * 3 + 2] = -0.7 + (c - Math.floor(c)) * 1.5;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame((state) => {
    if (!props.visible || !pointsRef.current) return;
    pointsRef.current.position.y =
      Math.sin(state.clock.elapsedTime * 0.45) * 0.035;
    pointsRef.current.rotation.y = state.clock.elapsedTime * 0.025;
  });

  if (!props.visible) return null;

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color="#ffdcb0"
        size={0.016}
        transparent
        opacity={0.34}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function setCameraFov(camera: THREE.Camera, fov: number): void {
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  if (Math.abs(camera.fov - fov) < 0.05) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

function syncStudioPose(
  camera: THREE.Camera,
  currentLook: THREE.Vector3,
  targetPos: THREE.Vector3,
  targetLook: THREE.Vector3,
  onDemand: boolean,
  dt: number,
): void {
  if (onDemand) {
    camera.position.copy(targetPos);
    currentLook.copy(targetLook);
  } else {
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      targetPos.x,
      4.2,
      dt,
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      targetPos.y,
      4.2,
      dt,
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      targetPos.z,
      4.2,
      dt,
    );
    currentLook.lerp(targetLook, 1 - Math.exp(-5 * dt));
  }
  camera.lookAt(currentLook);
}

export function StudioScene(props: {
  phase: WorldPhase;
  tier: PerformanceTier;
  onIntroComplete: () => void;
  onEnterPortal: () => void;
  onPortalComplete: () => void;
  portalProgressRef: MutableRefObject<number>;
}) {
  const [hovered, setHovered] = useState(false);
  const screenController = useMemo(() => createCodeScreenTexture(), []);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);

  // 开场和钻屏按真实时间推进：软件渲染下一帧可能要几百毫秒，
  // 按帧累加（dt 上限 0.05 秒）会把 4 秒开场拖成几十秒，主线程一直忙。
  const introClockRef = useRef<PhaseClock>(createPhaseClock());
  // 开场亮度（0.12 到 1），不受光照的材质每帧读它。
  const glowRef = useRef(props.phase === 'intro' ? 0.12 : 1);
  const portalClockRef = useRef<PhaseClock>(createPhaseClock());
  // 钻屏从镜头当时的位置出发（窄屏工位更靠后），避免第一帧跳动。
  const portalFromPos = useMemo(() => STUDIO_POS.clone(), []);
  const portalFromLook = useMemo(() => STUDIO_LOOK.clone(), []);
  const introDoneRef = useRef(false);
  const portalDoneRef = useRef(false);

  const lampLightRef = useRef<THREE.PointLight>(null);
  const screenLightRef = useRef<THREE.PointLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const currentLook = useMemo(() => STUDIO_LOOK.clone(), []);

  useEffect(() => {
    return () => screenController.dispose();
  }, [screenController]);

  useEffect(() => {
    if (props.phase === 'intro') {
      introClockRef.current = createPhaseClock();
      introDoneRef.current = false;
      props.portalProgressRef.current = 0;
      camera.position.copy(INTRO_START_POS);
      currentLook.copy(INTRO_START_LOOK);
      camera.lookAt(currentLook);
      setCameraFov(camera, 42);
    } else if (props.phase === 'studio') {
      introDoneRef.current = true;
      props.portalProgressRef.current = 0;
      setCameraFov(camera, 40);
    } else if (props.phase === 'portal') {
      portalClockRef.current = createPhaseClock();
      portalFromPos.copy(camera.position);
      portalFromLook.copy(currentLook);
      portalDoneRef.current = false;
    }
    invalidate();
  }, [
    props.phase,
    props.portalProgressRef,
    camera,
    currentLook,
    portalFromPos,
    portalFromLook,
    invalidate,
  ]);

  const stepIntro = (compact: boolean, onDemand: boolean) => {
    const raw = advancePhaseClock(
      introClockRef.current,
      performance.now() / 1000,
      INTRO_DURATION_S,
    );
    const eased = easeOutCubic(raw);
    targetPos.lerpVectors(INTRO_START_POS, STUDIO_POS, eased);
    if (compact) targetPos.z += 0.42;
    targetLook.lerpVectors(INTRO_START_LOOK, STUDIO_LOOK, eased);
    camera.position.copy(targetPos);
    currentLook.copy(targetLook);
    camera.lookAt(currentLook);
    if (raw >= 1 && !introDoneRef.current) {
      introDoneRef.current = true;
      props.onIntroComplete();
    } else if (onDemand) {
      invalidate();
    }
    return 0.12 + 0.88 * eased;
  };

  const stepPortal = (onDemand: boolean) => {
    const raw = advancePhaseClock(
      portalClockRef.current,
      performance.now() / 1000,
      PORTAL_DURATION_S,
    );
    const eased = easeInOutCubic(raw);
    props.portalProgressRef.current = eased;
    targetPos.lerpVectors(portalFromPos, PORTAL_END_POS, eased);
    targetLook.lerpVectors(portalFromLook, PORTAL_LOOK, eased);
    camera.position.copy(targetPos);
    currentLook.copy(targetLook);
    camera.lookAt(currentLook);
    setCameraFov(camera, 40 + eased * 38);
    if (raw >= 1 && !portalDoneRef.current) {
      portalDoneRef.current = true;
      props.onPortalComplete();
    } else if (onDemand) {
      invalidate();
    }
    return eased;
  };

  const applyStudioFrame = (
    pointerX: number,
    pointerY: number,
    compact: boolean,
    onDemand: boolean,
    dt: number,
  ) => {
    const px = onDemand ? 0 : pointerX * 0.18;
    const py = onDemand ? 0 : pointerY * 0.08;
    targetPos.set(
      STUDIO_POS.x + px,
      STUDIO_POS.y + py,
      STUDIO_POS.z + (compact ? 0.5 : 0),
    );
    targetLook.set(STUDIO_LOOK.x + px * 0.25, STUDIO_LOOK.y, STUDIO_LOOK.z);
    syncStudioPose(camera, currentLook, targetPos, targetLook, onDemand, dt);
  };

  const applyLights = (lightLevel: number, portalProgress: number) => {
    if (lampLightRef.current) lampLightRef.current.intensity = 4.2 * lightLevel;
    if (screenLightRef.current) {
      const hoverBoost = hovered ? 1.35 : 1.0;
      screenLightRef.current.intensity =
        (2.1 + portalProgress * 3.5) * lightLevel * hoverBoost;
    }
    if (rimLightRef.current) rimLightRef.current.intensity = 1.15 * lightLevel;
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const onDemand = props.tier === 'demand';
    const compact = state.size.width < 640;

    let lightLevel = 1;
    let portalProgress = 0;

    if (props.phase === 'intro') {
      lightLevel = stepIntro(compact, onDemand);
    } else if (props.phase === 'studio') {
      applyStudioFrame(state.pointer.x, state.pointer.y, compact, onDemand, dt);
    } else if (props.phase === 'portal') {
      portalProgress = stepPortal(onDemand);
    }

    glowRef.current = lightLevel;
    applyLights(lightLevel, portalProgress);
    screenController.update(
      state.clock.elapsedTime,
      hovered,
      props.phase === 'studio',
      portalProgress,
    );
  });

  const castShadow = props.tier === 'full';
  const screenEmissive =
    props.phase === 'portal' ? 1.85 : hovered ? 1.32 : 1.08;

  return (
    <group>
      <color attach="background" args={['#050811']} />
      <fog attach="fog" args={['#050811', 3.5, 14]} />

      {/* Low dark ambient fill */}
      <hemisphereLight args={['#1d2e4a', '#090b10', 0.48]} />

      {/* Warm amber architect desk lamp light (unshadowed point for low cost) */}
      <pointLight
        ref={lampLightRef}
        position={[0.8, 0.72, -0.15]}
        color="#ffbe73"
        intensity={4.2}
        distance={5.5}
        decay={1.8}
      />

      {/* Cool cyan glow cast onto keyboard & desk from the monitor */}
      <pointLight
        ref={screenLightRef}
        position={[0, 0.34, 0.32]}
        color="#38bdf8"
        intensity={1.9}
        distance={3.8}
        decay={2}
      />

      {/* Cold midnight moonlight / city rim light through the studio window */}
      <directionalLight
        ref={rimLightRef}
        position={[-1.4, 2.4, -3.2]}
        color="#5b8def"
        intensity={1.15}
      />

      {/* Subtle top-front key light so matte metallic edges read cleanly */}
      <directionalLight
        position={[1.8, 2.8, 2.2]}
        color="#cbd5e1"
        intensity={0.42}
        castShadow={castShadow}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-2.4, 2.4, 2.2, -1.6, 0.5, 10]}
        />
      </directionalLight>

      <StudioProps
        tier={props.tier}
        screenController={screenController}
        hovered={hovered}
        screenEmissive={screenEmissive}
        glowRef={glowRef}
        interactive={props.phase === 'studio'}
        onHoverChange={setHovered}
        onEnterPortal={props.onEnterPortal}
      />

      <LampDustMotes visible={props.tier !== 'demand'} />
    </group>
  );
}
