/**
 * 依赖输入：当前阶段 phase、性能档位 tier、轻量软件渲染标志、阶段回调与门户进度 ref。
 * 目标输出：驱动第一幕暗场推镜、第二幕工位交互与第三幕钻屏推进的完整工作室场景；
 *   窄屏下自适应机位与视场角保证主副双屏完整入画，软件渲染下改为单帧静态呈现避免持续动画。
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
  computeStudioFraming,
  createPhaseClock,
  easeInOutCubic,
  easeOutCubic,
  INTRO_DURATION_S,
  type PhaseClock,
  PORTAL_DURATION_S,
  type WorldPhase,
} from '#/lib/world-physics.ts';
import {
  createCodeScreenTexture,
  type StudioTelemetry,
} from './screen-texture.ts';
import { StudioProps } from './studio-props.tsx';

const EMPTY_TELEMETRY: StudioTelemetry = {
  contributions: null,
  xFollowers: null,
};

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

function applyCameraPose(
  camera: THREE.Camera,
  currentLook: THREE.Vector3,
  pos: readonly [number, number, number],
  look: readonly [number, number, number],
  fov: number,
): void {
  camera.position.set(pos[0], pos[1], pos[2]);
  currentLook.set(look[0], look[1], look[2]);
  camera.lookAt(currentLook);
  setCameraFov(camera, fov);
}

function applyIntroStartPose(
  camera: THREE.Camera,
  currentLook: THREE.Vector3,
  framing: ReturnType<typeof computeStudioFraming>,
  lightweight: boolean,
): number {
  if (lightweight) {
    applyCameraPose(
      camera,
      currentLook,
      framing.studioPos,
      framing.studioLook,
      framing.studioFov,
    );
    return 1;
  }
  applyCameraPose(
    camera,
    currentLook,
    framing.introStartPos,
    framing.introStartLook,
    framing.introStartFov,
  );
  return 0.12;
}

function readCameraFov(camera: THREE.Camera, fallback: number): number {
  return camera instanceof THREE.PerspectiveCamera ? camera.fov : fallback;
}

function syncStudioPose(
  camera: THREE.Camera,
  currentLook: THREE.Vector3,
  targetPos: THREE.Vector3,
  targetLook: THREE.Vector3,
  targetFov: number,
  onDemand: boolean,
  dt: number,
): void {
  if (onDemand) {
    camera.position.copy(targetPos);
    currentLook.copy(targetLook);
    setCameraFov(camera, targetFov);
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
    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 4.8, dt);
      setCameraFov(camera, nextFov);
    }
  }
  camera.lookAt(currentLook);
}

export function StudioScene(props: {
  phase: WorldPhase;
  tier: PerformanceTier;
  lightweight: boolean;
  telemetry?: StudioTelemetry;
  onIntroComplete: () => void;
  onEnterPortal: () => void;
  onPortalComplete: () => void;
  portalProgressRef: MutableRefObject<number>;
}) {
  const [hovered, setHovered] = useState(false);
  const screenController = useMemo(() => createCodeScreenTexture(), []);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const framing = useMemo(
    () => computeStudioFraming(size.width, size.height),
    [size.width, size.height],
  );
  const framingRef = useRef(framing);
  framingRef.current = framing;

  // 开场和钻屏按真实时间推进，避免低帧率把几秒的镜头拖长。
  const introClockRef = useRef<PhaseClock>(createPhaseClock());
  // 开场亮度（0.12 到 1），软件渲染轻量模式下直接满亮度单帧呈现。
  const glowRef = useRef(
    props.phase === 'intro' && !props.lightweight ? 0.12 : 1,
  );
  const portalClockRef = useRef<PhaseClock>(createPhaseClock());
  // 钻屏从镜头当时的位置、注视点与视场角出发，窄屏下第一帧不跳动。
  const portalFromPos = useMemo(() => new THREE.Vector3(0, 0.82, 1.96), []);
  const portalFromLook = useMemo(() => new THREE.Vector3(0, 0.44, -0.28), []);
  const portalFromFovRef = useRef(40);
  const introDoneRef = useRef(false);
  const portalDoneRef = useRef(false);

  const lampLightRef = useRef<THREE.PointLight>(null);
  const screenLightRef = useRef<THREE.PointLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const introStartVec = useMemo(() => new THREE.Vector3(), []);
  const introStartLookVec = useMemo(() => new THREE.Vector3(), []);
  const studioPosVec = useMemo(() => new THREE.Vector3(), []);
  const studioLookVec = useMemo(() => new THREE.Vector3(), []);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const currentLook = useMemo(() => new THREE.Vector3(0, 0.44, -0.28), []);

  useEffect(() => {
    return () => screenController.dispose();
  }, [screenController]);

  useEffect(() => {
    const f = framingRef.current;
    if (props.phase === 'intro') {
      introClockRef.current = createPhaseClock();
      introDoneRef.current = false;
      props.portalProgressRef.current = 0;
      glowRef.current = applyIntroStartPose(
        camera,
        currentLook,
        f,
        props.lightweight,
      );
      invalidate();
      return;
    }
    if (props.phase === 'studio') {
      introDoneRef.current = true;
      glowRef.current = 1;
      props.portalProgressRef.current = 0;
      if (props.lightweight || props.tier === 'demand') {
        applyCameraPose(
          camera,
          currentLook,
          f.studioPos,
          f.studioLook,
          f.studioFov,
        );
      }
      invalidate();
      return;
    }
    if (props.phase === 'portal') {
      portalClockRef.current = createPhaseClock();
      portalFromPos.copy(camera.position);
      portalFromLook.copy(currentLook);
      portalFromFovRef.current = readCameraFov(camera, f.studioFov);
      portalDoneRef.current = false;
      invalidate();
    }
  }, [
    props.phase,
    props.lightweight,
    props.tier,
    props.portalProgressRef,
    camera,
    currentLook,
    portalFromPos,
    portalFromLook,
    invalidate,
  ]);

  // 窗口尺寸或横竖屏切换时按需模式下也要立即重算构图。
  useEffect(() => {
    if (props.phase === 'portal') return;
    if (props.lightweight || props.tier === 'demand') {
      camera.position.set(...framing.studioPos);
      currentLook.set(...framing.studioLook);
      camera.lookAt(currentLook);
      setCameraFov(camera, framing.studioFov);
    }
    invalidate();
  }, [
    framing,
    props.phase,
    props.lightweight,
    props.tier,
    camera,
    currentLook,
    invalidate,
  ]);

  const stepIntro = (onDemand: boolean) => {
    const f = framingRef.current;
    if (props.lightweight) {
      camera.position.set(...f.studioPos);
      currentLook.set(...f.studioLook);
      camera.lookAt(currentLook);
      setCameraFov(camera, f.studioFov);
      return 1;
    }
    const raw = advancePhaseClock(
      introClockRef.current,
      performance.now() / 1000,
      INTRO_DURATION_S,
    );
    const eased = easeOutCubic(raw);
    introStartVec.set(...f.introStartPos);
    studioPosVec.set(...f.studioPos);
    introStartLookVec.set(...f.introStartLook);
    studioLookVec.set(...f.studioLook);

    targetPos.lerpVectors(introStartVec, studioPosVec, eased);
    targetLook.lerpVectors(introStartLookVec, studioLookVec, eased);
    camera.position.copy(targetPos);
    currentLook.copy(targetLook);
    camera.lookAt(currentLook);
    setCameraFov(
      camera,
      THREE.MathUtils.lerp(f.introStartFov, f.studioFov, eased),
    );
    if (raw >= 1 && !introDoneRef.current) {
      introDoneRef.current = true;
      props.onIntroComplete();
    } else if (onDemand) {
      invalidate();
    }
    return 0.12 + 0.88 * eased;
  };

  const stepPortal = (onDemand: boolean) => {
    if (props.lightweight) {
      props.portalProgressRef.current = 0.5;
      return 0.5;
    }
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
    const startFov = portalFromFovRef.current;
    const endFov = Math.max(78, startFov + 28);
    setCameraFov(camera, THREE.MathUtils.lerp(startFov, endFov, eased));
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
    onDemand: boolean,
    dt: number,
  ) => {
    const f = framingRef.current;
    const px = onDemand ? 0 : pointerX * 0.16;
    const py = onDemand ? 0 : pointerY * 0.07;
    targetPos.set(f.studioPos[0] + px, f.studioPos[1] + py, f.studioPos[2]);
    targetLook.set(
      f.studioLook[0] + px * 0.25,
      f.studioLook[1],
      f.studioLook[2],
    );
    syncStudioPose(
      camera,
      currentLook,
      targetPos,
      targetLook,
      f.studioFov,
      onDemand,
      dt,
    );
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

    let lightLevel = 1;
    let portalProgress = 0;

    if (props.phase === 'intro') {
      lightLevel = stepIntro(onDemand);
    } else if (props.phase === 'studio') {
      applyStudioFrame(state.pointer.x, state.pointer.y, onDemand, dt);
    } else if (props.phase === 'portal') {
      portalProgress = stepPortal(onDemand);
    }

    glowRef.current = lightLevel;
    applyLights(lightLevel, portalProgress);
    screenController.update(
      props.lightweight ? 0 : state.clock.elapsedTime,
      hovered,
      props.phase === 'studio' || props.lightweight,
      portalProgress,
    );
  });

  const castShadow = props.tier === 'full';
  const screenEmissive =
    props.phase === 'portal' ? 1.85 : hovered ? 1.32 : 1.08;

  return (
    <group>
      <color attach="background" args={['#050811']} />
      <fog attach="fog" args={['#050811', framing.fogNear, framing.fogFar]} />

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
        telemetry={props.telemetry ?? EMPTY_TELEMETRY}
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
