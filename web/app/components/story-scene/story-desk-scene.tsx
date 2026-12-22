/**
 * 依赖输入：工位子阶段（intro / ready / portal）、天色光照、副屏遥测数据、
 *   共享办公室场景根节点 ref、性能档位与交互回调。
 * 目标输出：深夜数字工位与电影开场；主屏复现共享办公室场景的节流实时 RenderTarget 画面
 *   （低档静态抓帧）；桌面右侧放置可悬停高亮的委托信；点击主屏后镜头真正穿过主屏平面并
 *   与全视口实时办公室画面交叉淡化，无缝衔接办公室落地机位。
 * 任务边界：复用 studio-scene 的桌面硬件与副屏遥测贴图，不管理 HTML 面板或页面路由。
 */
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  AcousticSlats,
  ArchitectDeskLamp,
  AudioDac,
  CoffeeMugWithSteam,
  createDeskWoodTexture,
  createSideScreenTexture,
  type GlowRef,
  isCompactSideScreen,
  MechanicalKeyboard,
  NightCityBackdrop,
  type StudioTelemetry,
  WirelessMouse,
} from '#/components/studio-scene/index.ts';
import {
  evaluatePortalPassThrough,
  MAIN_SCREEN_HEIGHT,
  MAIN_SCREEN_WIDTH,
  PORTAL_PASS_THROUGH_DURATION_S,
  type PortalMode,
  resolvePortalMode,
} from '#/lib/portal-transition.ts';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import { OFFICE_LIVE_FEED_CAMERA } from '#/lib/story-office-layout.ts';
import type { OfficeLightingSpec } from '#/lib/story-time.ts';
import {
  advancePhaseClock,
  computeStudioFraming,
  createPhaseClock,
  easeOutCubic,
  INTRO_DURATION_S,
  type PhaseClock,
  type Vec3Tuple,
} from '#/lib/studio-framing.ts';
import type { DeskFocusTarget } from './desk-sr-actions.ts';
import { InteractBeacon } from './office-props.tsx';
import {
  createLetterEnvelopeTexture,
  createLiveScreenOverlayTexture,
} from './office-textures.ts';
import { usePointerClickCheck } from './pointer-guard.tsx';

export type DeskSubPhase = 'intro' | 'ready' | 'portal';

const CROSSFADE_QUAD_DISTANCE = 0.2;
const CROSSFADE_FORWARD = new THREE.Vector3();

function setFov(camera: THREE.Camera, fov: number): void {
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  if (Math.abs(camera.fov - fov) < 0.05) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

function applyPose(
  camera: THREE.Camera,
  look: THREE.Vector3,
  pos: readonly [number, number, number],
  target: readonly [number, number, number],
  fov: number,
): void {
  camera.position.set(pos[0], pos[1], pos[2]);
  look.set(target[0], target[1], target[2]);
  camera.lookAt(look);
  setFov(camera, fov);
}

/** 桌面右侧可交互「委托信」信封道具（悬停或键盘聚焦时上浮并微亮暖金边）。 */
function CommissionLetterProp(props: {
  interactive: boolean;
  focused: boolean;
  animate: boolean;
  onOpenLetter: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const highlighted = hovered || props.focused;
  const groupRef = useRef<THREE.Group>(null);
  const letterTex = useMemo(() => createLetterEnvelopeTexture(), []);

  useEffect(() => () => letterTex.dispose(), [letterTex]);
  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const targetY = highlighted ? 0.032 : 0.014;
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      targetY,
      10,
      Math.min(delta, 0.05),
    );
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive) return;
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = () => {
    setHovered(false);
    document.body.style.cursor = '';
  };

  const isPointerClick = usePointerClickCheck();
  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive || !isPointerClick(e)) return;
    e.stopPropagation();
    document.body.style.cursor = '';
    props.onOpenLetter();
  };

  return (
    <group
      ref={groupRef}
      position={[0.47, 0.014, 0.4]}
      rotation={[0, -0.24, 0]}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
      onPointerUp={handlePointerUp}
    >
      {/* 底部悬停暖光托边 */}
      <mesh position={[0, -0.002, 0]}>
        <boxGeometry args={[0.295, 0.004, 0.205]} />
        <meshStandardMaterial
          color="#f59e0b"
          emissive="#fbbf24"
          emissiveIntensity={highlighted ? 1.25 : 0.12}
          roughness={0.4}
        />
      </mesh>
      {/* 信封实体 */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.275, 0.011, 0.188]} />
        <meshStandardMaterial color="#f5ebd6" roughness={0.72} />
      </mesh>
      {/* 顶面印刷与火漆印章纹理 */}
      <mesh position={[0, 0.0062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.268, 0.18]} />
        <meshStandardMaterial
          map={letterTex}
          emissive={highlighted ? '#ffdf9e' : '#000000'}
          emissiveIntensity={highlighted ? 0.22 : 0}
          roughness={0.62}
        />
      </mesh>
      {/* 微微露出的内页信纸角 */}
      <mesh position={[0.012, 0.004, -0.015]} rotation={[0, 0.06, 0]}>
        <boxGeometry args={[0.255, 0.004, 0.165]} />
        <meshStandardMaterial color="#fffdf7" roughness={0.75} />
      </mesh>
      {props.interactive ? (
        <InteractBeacon
          position={[0, 0.11, 0]}
          color="#fbbf24"
          radius={0.018}
          phase={0.7}
          animate={props.animate}
        />
      ) : null}
    </group>
  );
}

function shouldRenderLiveFeed(
  captured: number,
  now: number,
  lastRender: number,
  tier: PerformanceTier,
  lightweight: boolean,
): boolean {
  if (captured < 2) return true;
  if (lightweight || tier === 'demand') return false;
  const minInterval = tier === 'full' ? 0.12 : 0.34;
  return now - lastRender >= minInterval;
}

function computePortalTargetSize(
  width: number,
  height: number,
  dpr: number,
  tier: PerformanceTier,
): readonly [number, number] {
  const safeW = Math.max(1, Math.round(width * dpr));
  const safeH = Math.max(1, Math.round(height * dpr));
  const maxLongEdge = tier === 'full' ? 1280 : 844;
  const longEdge = Math.max(safeW, safeH);
  if (longEdge <= maxLongEdge) return [safeW, safeH];
  const scale = maxLongEdge / longEdge;
  return [
    Math.max(1, Math.round(safeW * scale)),
    Math.max(1, Math.round(safeH * scale)),
  ];
}

/** 离屏办公室实时直播与穿屏交叉淡化 RenderTarget 控制器：复用常驻的共享办公室场景节点。 */
function useLiveOfficeFeed(params: {
  tier: PerformanceTier;
  lightweight: boolean;
  lighting: OfficeLightingSpec;
  deskRootRef: MutableRefObject<THREE.Group | null>;
  officeRootRef: MutableRefObject<THREE.Group | null>;
  portalActive: boolean;
}) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const size = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);

  const officeBg = useMemo(
    () => new THREE.Color(params.lighting.fogColor),
    [params.lighting.fogColor],
  );
  const officeFog = useMemo(
    () => new THREE.Fog(params.lighting.fogColor, 26, 62),
    [params.lighting.fogColor],
  );

  const previewCam = useMemo(() => {
    const cam = new THREE.PerspectiveCamera(
      OFFICE_LIVE_FEED_CAMERA.fov,
      MAIN_SCREEN_WIDTH / MAIN_SCREEN_HEIGHT,
      0.1,
      140,
    );
    cam.position.set(...OFFICE_LIVE_FEED_CAMERA.position);
    cam.lookAt(...OFFICE_LIVE_FEED_CAMERA.lookAt);
    return cam;
  }, []);

  const portalCam = useMemo(() => {
    const cam = new THREE.PerspectiveCamera(
      OFFICE_LIVE_FEED_CAMERA.fov,
      1.6,
      0.1,
      140,
    );
    cam.position.set(...OFFICE_LIVE_FEED_CAMERA.position);
    cam.lookAt(...OFFICE_LIVE_FEED_CAMERA.lookAt);
    return cam;
  }, []);

  const resW = params.tier === 'full' ? 640 : 320;
  const resH = params.tier === 'full' ? 360 : 180;
  const renderTarget = useMemo(
    () =>
      new THREE.WebGLRenderTarget(resW, resH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      }),
    [resW, resH],
  );
  useEffect(() => () => renderTarget.dispose(), [renderTarget]);

  const [portalW, portalH] = computePortalTargetSize(
    size.width,
    size.height,
    dpr,
    params.tier,
  );
  const portalTarget = useMemo(() => {
    if (!params.portalActive) return null;
    const supportsHalfFloat =
      gl.capabilities.isWebGL2 &&
      Boolean(gl.extensions.get('EXT_color_buffer_half_float'));
    return new THREE.WebGLRenderTarget(portalW, portalH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    });
  }, [params.portalActive, portalW, portalH, gl]);
  useEffect(() => () => portalTarget?.dispose(), [portalTarget]);

  const renderOfficeToTarget = useCallback(
    (
      target: THREE.WebGLRenderTarget,
      cam: THREE.PerspectiveCamera,
      useShadows: boolean,
    ) => {
      const deskRoot = params.deskRootRef.current;
      const officeRoot = params.officeRootRef.current;
      if (!deskRoot || !officeRoot) return;

      const prevTarget = gl.getRenderTarget();
      const prevShadow = gl.shadowMap.enabled;
      const prevBg = scene.background;
      const prevFog = scene.fog;
      const prevDeskVis = deskRoot.visible;
      const prevOfficeVis = officeRoot.visible;
      try {
        deskRoot.visible = false;
        officeRoot.visible = true;
        scene.background = officeBg;
        scene.fog = officeFog;
        gl.shadowMap.enabled = useShadows;
        gl.setRenderTarget(target);
        gl.clear();
        gl.render(scene, cam);
      } finally {
        gl.setRenderTarget(prevTarget);
        gl.shadowMap.enabled = prevShadow;
        scene.background = prevBg;
        scene.fog = prevFog;
        officeRoot.visible = prevOfficeVis;
        deskRoot.visible = prevDeskVis;
      }
    },
    [gl, scene, officeBg, officeFog, params.deskRootRef, params.officeRootRef],
  );

  const renderPortalFrame = useCallback(
    (aspect: number, useShadows: boolean) => {
      if (!portalTarget) return;
      if (Math.abs(portalCam.aspect - aspect) > 1e-4) {
        portalCam.aspect = aspect;
        portalCam.updateProjectionMatrix();
      }
      renderOfficeToTarget(portalTarget, portalCam, useShadows);
    },
    [portalTarget, portalCam, renderOfficeToTarget],
  );

  const lastRenderRef = useRef(-1);
  const capturedFramesRef = useRef(0);
  const lightingKey = `${params.lighting.phase}|${params.lighting.skyTop}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 天色或分辨率变化时重抓一帧
  useEffect(() => {
    capturedFramesRef.current = 0;
    lastRenderRef.current = -1;
  }, [lightingKey, renderTarget]);

  useFrame((state) => {
    if (!params.officeRootRef.current || !params.deskRootRef.current) return;
    const now = state.clock.elapsedTime;
    if (
      !shouldRenderLiveFeed(
        capturedFramesRef.current,
        now,
        lastRenderRef.current,
        params.tier,
        params.lightweight,
      )
    ) {
      return;
    }

    lastRenderRef.current = now;
    capturedFramesRef.current += 1;
    renderOfficeToTarget(renderTarget, previewCam, false);
  });

  return {
    texture: renderTarget.texture,
    portalTexture: portalTarget?.texture ?? null,
    renderPortalFrame,
  };
}

function DeskStudioProps(props: {
  tier: PerformanceTier;
  animate: boolean;
  compactSideScreen: boolean;
  telemetry: StudioTelemetry;
  liveFeedTexture: THREE.Texture;
  overlayTexture: THREE.CanvasTexture;
  liveOverlayOpacityRef: MutableRefObject<number>;
  screenHighlighted: boolean;
  letterFocused: boolean;
  glowRef: GlowRef;
  interactive: boolean;
  onScreenHover: (hovered: boolean) => void;
  onEnterOffice: () => void;
  onOpenLetter: () => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const deskTexture = useMemo(() => createDeskWoodTexture(), []);
  const sideScreenTexture = useMemo(
    () =>
      createSideScreenTexture(props.telemetry, {
        compact: props.compactSideScreen,
      }),
    [props.telemetry, props.compactSideScreen],
  );
  const screenMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const overlayMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sideMatRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(() => {
    const g = props.glowRef.current;
    screenMatRef.current?.color.setScalar(g);
    if (overlayMatRef.current) {
      overlayMatRef.current.color.setScalar(g);
      const overlayAlpha = props.liveOverlayOpacityRef.current;
      overlayMatRef.current.opacity = overlayAlpha;
      overlayMatRef.current.visible = overlayAlpha > 0.005;
    }
    sideMatRef.current?.color.setScalar(g);
  });

  useEffect(() => () => deskTexture.dispose(), [deskTexture]);
  useEffect(() => {
    invalidate();
    return () => sideScreenTexture.dispose();
  }, [sideScreenTexture, invalidate]);

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive) return;
    e.stopPropagation();
    props.onScreenHover(true);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = () => {
    props.onScreenHover(false);
    document.body.style.cursor = '';
  };

  const isPointerClick = usePointerClickCheck();
  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive || !isPointerClick(e)) return;
    e.stopPropagation();
    document.body.style.cursor = '';
    props.onEnterOffice();
  };

  return (
    <group>
      {/* 暗木桌面与桌垫 */}
      <mesh position={[0, -0.04, 0.08]} receiveShadow>
        <boxGeometry args={[3.6, 0.08, 1.75]} />
        <meshStandardMaterial
          map={deskTexture}
          roughness={0.52}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[0, -0.04, 0.96]}>
        <boxGeometry args={[3.6, 0.072, 0.012]} />
        <meshStandardMaterial
          color="#2b3444"
          metalness={0.85}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0.04, 0.004, 0.22]} receiveShadow>
        <boxGeometry args={[1.68, 0.008, 0.72]} />
        <meshStandardMaterial
          color="#10151e"
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>

      {/* 深夜工作室后墙与夜窗 */}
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
      <mesh position={[0.1, 1.0, -1.29]}>
        <boxGeometry args={[0.045, 2.2, 0.06]} />
        <meshStandardMaterial color="#1b2230" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0.1, 1.25, -1.29]}>
        <boxGeometry args={[2.45, 0.04, 0.06]} />
        <meshStandardMaterial color="#1b2230" metalness={0.7} roughness={0.4} />
      </mesh>

      <AcousticSlats />
      <NightCityBackdrop glowRef={props.glowRef} />

      {/* 中央主屏：实时办公室画面 */}
      <group position={[0, 0.56, -0.36]}>
        <mesh position={[0, -0.548, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.018, 0.24]} />
          <meshStandardMaterial
            color="#1c2330"
            metalness={0.86}
            roughness={0.24}
          />
        </mesh>
        <mesh position={[0, -0.28, -0.07]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[0.075, 0.54, 0.036]} />
          <meshStandardMaterial
            color="#202838"
            metalness={0.84}
            roughness={0.26}
          />
        </mesh>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.34, 0.79, 0.048]} />
          <meshStandardMaterial
            color="#121722"
            metalness={0.78}
            roughness={0.26}
          />
        </mesh>
        <mesh position={[0, 0, 0.022]}>
          <boxGeometry args={[1.31, 0.76, 0.006]} />
          <meshStandardMaterial
            color="#0b1018"
            emissive={props.screenHighlighted ? '#38bdf8' : '#12406a'}
            emissiveIntensity={props.screenHighlighted ? 1.0 : 0.3}
            roughness={0.35}
          />
        </mesh>
        {/* 实时办公室 RenderTarget 画面（经由主通道自动 ACES + sRGB 映射） */}
        <mesh
          position={[0, 0, 0.027]}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
          onPointerUp={handlePointerUp}
        >
          <planeGeometry args={[1.26, 0.72]} />
          <meshBasicMaterial ref={screenMatRef} map={props.liveFeedTexture} />
        </mesh>
        {/* 顶部 LIVE 标签与底部提示条叠加层 */}
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[1.26, 0.72]} />
          <meshBasicMaterial
            ref={overlayMatRef}
            map={props.overlayTexture}
            transparent
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 左侧竖屏遥测显示器（GitHub 总 Stars + 贡献热力图） */}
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
            ref={sideMatRef}
            map={sideScreenTexture}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 桌面硬件道具 + 右侧委托信 */}
      <MechanicalKeyboard position={[-0.17, 0.008, 0.27]} />
      <WirelessMouse position={[0.24, 0.018, 0.27]} />
      <AudioDac position={[0.78, 0.028, -0.26]} />
      <CoffeeMugWithSteam
        animate={props.tier !== 'demand'}
        position={[0.92, 0, 0.06]}
      />
      <CommissionLetterProp
        interactive={props.interactive}
        focused={props.letterFocused}
        animate={props.animate}
        onOpenLetter={props.onOpenLetter}
      />
      <ArchitectDeskLamp glowRef={props.glowRef} />
    </group>
  );
}

export type StoryDeskSceneProps = {
  readonly deskRootRef: MutableRefObject<THREE.Group | null>;
  readonly officeRootRef: MutableRefObject<THREE.Group | null>;
  readonly portalEdgeRef?: MutableRefObject<HTMLDivElement | null>;
  readonly subPhase: DeskSubPhase;
  readonly tier: PerformanceTier;
  readonly lightweight: boolean;
  readonly reducedMotion?: boolean;
  readonly isTouch: boolean;
  readonly keyboardFocusTarget?: DeskFocusTarget;
  readonly telemetry: StudioTelemetry;
  readonly lighting: OfficeLightingSpec;
  readonly onIntroComplete: () => void;
  readonly onEnterOffice: () => void;
  readonly onPortalComplete: () => void;
  readonly onOpenLetter: () => void;
};

function stepIntroCamera(params: {
  clock: PhaseClock;
  camera: THREE.Camera;
  currentLook: THREE.Vector3;
  f: ReturnType<typeof computeStudioFraming>;
  onDemand: boolean;
  doneRef: { current: boolean };
  onComplete: () => void;
  invalidate: () => void;
}): number {
  const raw = advancePhaseClock(
    params.clock,
    performance.now() / 1000,
    INTRO_DURATION_S,
  );
  const e = easeOutCubic(raw);
  params.camera.position.set(
    THREE.MathUtils.lerp(params.f.introStartPos[0], params.f.studioPos[0], e),
    THREE.MathUtils.lerp(params.f.introStartPos[1], params.f.studioPos[1], e),
    THREE.MathUtils.lerp(params.f.introStartPos[2], params.f.studioPos[2], e),
  );
  params.currentLook.set(
    THREE.MathUtils.lerp(params.f.introStartLook[0], params.f.studioLook[0], e),
    THREE.MathUtils.lerp(params.f.introStartLook[1], params.f.studioLook[1], e),
    THREE.MathUtils.lerp(params.f.introStartLook[2], params.f.studioLook[2], e),
  );
  params.camera.lookAt(params.currentLook);
  setFov(
    params.camera,
    THREE.MathUtils.lerp(params.f.introStartFov, params.f.studioFov, e),
  );
  if (raw >= 1 && !params.doneRef.current) {
    params.doneRef.current = true;
    params.onComplete();
  } else if (params.onDemand) {
    params.invalidate();
  }
  return 0.12 + 0.88 * e;
}

function positionCrossfadeQuad(
  quad: THREE.Mesh,
  camera: THREE.Camera,
  fov: number,
  aspect: number,
): void {
  camera.updateMatrixWorld();
  CROSSFADE_FORWARD.set(0, 0, -1).applyQuaternion(camera.quaternion);
  quad.position
    .copy(camera.position)
    .addScaledVector(CROSSFADE_FORWARD, CROSSFADE_QUAD_DISTANCE);
  quad.quaternion.copy(camera.quaternion);
  const halfH =
    Math.tan(THREE.MathUtils.degToRad(fov) * 0.5) * CROSSFADE_QUAD_DISTANCE;
  const halfW = halfH * aspect;
  quad.scale.set(halfW * 2.04, halfH * 2.04, 1);
}

function stepPortalCamera(params: {
  clock: PhaseClock;
  camera: THREE.Camera;
  currentLook: THREE.Vector3;
  fromPos: Vec3Tuple;
  fromLook: Vec3Tuple;
  fromFov: number;
  aspect: number;
  useShadows: boolean;
  liveOverlayOpacityRef: MutableRefObject<number>;
  fadeQuad: THREE.Mesh | null;
  fadeMat: THREE.MeshBasicMaterial | null;
  portalEdgeEl: HTMLDivElement | null;
  renderPortalFrame: (aspect: number, useShadows: boolean) => void;
  onDemand: boolean;
  doneRef: { current: boolean };
  onComplete: () => void;
  invalidate: () => void;
}): void {
  const raw = advancePhaseClock(
    params.clock,
    performance.now() / 1000,
    PORTAL_PASS_THROUGH_DURATION_S,
  );
  const frame = evaluatePortalPassThrough({
    rawProgress: raw,
    fromPos: params.fromPos,
    fromLook: params.fromLook,
    fromFov: params.fromFov,
    aspect: params.aspect,
  });
  applyPose(
    params.camera,
    params.currentLook,
    frame.cameraPos,
    frame.cameraLook,
    frame.cameraFov,
  );
  params.liveOverlayOpacityRef.current = frame.liveOverlayOpacity;

  if (params.portalEdgeEl) {
    params.portalEdgeEl.style.opacity = frame.edgeGlowOpacity.toFixed(3);
  }

  if (params.fadeQuad && params.fadeMat) {
    if (frame.officeFeedOpacity > 0.001) {
      params.renderPortalFrame(params.aspect, params.useShadows);
      positionCrossfadeQuad(
        params.fadeQuad,
        params.camera,
        frame.cameraFov,
        params.aspect,
      );
      params.fadeMat.opacity = frame.officeFeedOpacity;
      params.fadeQuad.visible = true;
    } else {
      params.fadeQuad.visible = false;
      params.fadeMat.opacity = 0;
    }
  }

  if (raw >= 1 && !params.doneRef.current) {
    params.doneRef.current = true;
    params.onComplete();
  } else if (params.onDemand) {
    params.invalidate();
  }
}

function stepReadyCamera(params: {
  camera: THREE.Camera;
  currentLook: THREE.Vector3;
  f: ReturnType<typeof computeStudioFraming>;
  pointerX: number;
  pointerY: number;
  staticCam: boolean;
  dt: number;
}): void {
  const px = params.staticCam ? 0 : params.pointerX * 0.14;
  const py = params.staticCam ? 0 : params.pointerY * 0.06;
  const { camera, currentLook, f, dt } = params;
  camera.position.x = THREE.MathUtils.damp(
    camera.position.x,
    f.studioPos[0] + px,
    4.2,
    dt,
  );
  camera.position.y = THREE.MathUtils.damp(
    camera.position.y,
    f.studioPos[1] + py,
    4.2,
    dt,
  );
  camera.position.z = THREE.MathUtils.damp(
    camera.position.z,
    f.studioPos[2],
    4.2,
    dt,
  );
  currentLook.x = THREE.MathUtils.damp(
    currentLook.x,
    f.studioLook[0] + px * 0.25,
    5,
    dt,
  );
  currentLook.y = THREE.MathUtils.damp(currentLook.y, f.studioLook[1], 5, dt);
  currentLook.z = THREE.MathUtils.damp(currentLook.z, f.studioLook[2], 5, dt);
  camera.lookAt(currentLook);
  setFov(camera, f.studioFov);
}

/**
 * 减少动态效果（非软件渲染）时没有过渡动画，也没有软件渲染的 520ms 计时器，
 * 这里直接结束开场与钻屏，避免停在开场机位或一直显示钻屏遮罩。
 */
function finishReducedMotionPhase(params: {
  subPhase: StoryDeskSceneProps['subPhase'];
  portalMode: PortalMode;
  introDoneRef: { current: boolean };
  portalDoneRef: { current: boolean };
  onIntroComplete: () => void;
  onPortalComplete: () => void;
}) {
  if (params.portalMode !== 'instant') return;
  if (params.subPhase === 'intro' && !params.introDoneRef.current) {
    params.introDoneRef.current = true;
    params.onIntroComplete();
  } else if (params.subPhase === 'portal' && !params.portalDoneRef.current) {
    params.portalDoneRef.current = true;
    params.onPortalComplete();
  }
}

export function StoryDeskScene(props: StoryDeskSceneProps) {
  const [screenHovered, setScreenHovered] = useState(false);
  const screenHighlighted =
    screenHovered || props.keyboardFocusTarget === 'screen';
  const letterFocused = props.keyboardFocusTarget === 'letter';
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const portalMode = resolvePortalMode({
    lightweight: props.lightweight,
    reducedMotion: Boolean(props.reducedMotion),
  });
  const aspect = size.height > 0 ? size.width / size.height : 1.6;

  const framing = useMemo(
    () => computeStudioFraming(size.width, size.height),
    [size.width, size.height],
  );
  const compactSideScreen = isCompactSideScreen(size.width, size.height);
  const framingRef = useRef(framing);
  framingRef.current = framing;

  const overlayTexture = useMemo(
    () => createLiveScreenOverlayTexture(props.isTouch),
    [props.isTouch],
  );
  useEffect(() => () => overlayTexture.dispose(), [overlayTexture]);

  const {
    texture: liveFeedTexture,
    portalTexture,
    renderPortalFrame,
  } = useLiveOfficeFeed({
    tier: props.tier,
    lightweight: props.lightweight,
    lighting: props.lighting,
    deskRootRef: props.deskRootRef,
    officeRootRef: props.officeRootRef,
    portalActive: props.subPhase === 'portal' && portalMode === 'pass_through',
  });

  const introClockRef = useRef<PhaseClock>(createPhaseClock());
  const portalClockRef = useRef<PhaseClock>(createPhaseClock());
  const glowRef = useRef(
    props.subPhase === 'intro' && portalMode === 'pass_through' ? 0.12 : 1,
  );
  const liveOverlayOpacityRef = useRef(1);
  const portalFromPosRef = useRef<Vec3Tuple>([0, 0.82, 1.96]);
  const portalFromLookRef = useRef<Vec3Tuple>([0, 0.44, -0.28]);
  const portalFromFovRef = useRef(40);
  const introDoneRef = useRef(false);
  const portalDoneRef = useRef(false);
  const currentLook = useMemo(() => new THREE.Vector3(0, 0.44, -0.28), []);
  const lampRef = useRef<THREE.PointLight>(null);
  const screenLightRef = useRef<THREE.PointLight>(null);
  const fadeQuadRef = useRef<THREE.Mesh>(null);
  const fadeMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const applyIntroStart = useCallback(() => {
    const f = framingRef.current;
    introClockRef.current = createPhaseClock();
    introDoneRef.current = false;
    liveOverlayOpacityRef.current = 1;
    const snap = portalMode !== 'pass_through';
    glowRef.current = snap ? 1 : 0.12;
    if (snap) {
      applyPose(camera, currentLook, f.studioPos, f.studioLook, f.studioFov);
      return;
    }
    applyPose(
      camera,
      currentLook,
      f.introStartPos,
      f.introStartLook,
      f.introStartFov,
    );
  }, [portalMode, camera, currentLook]);

  const applyPortalStart = useCallback(() => {
    const f = framingRef.current;
    portalClockRef.current = createPhaseClock();
    portalFromPosRef.current = [
      camera.position.x,
      camera.position.y,
      camera.position.z,
    ];
    portalFromLookRef.current = [currentLook.x, currentLook.y, currentLook.z];
    portalFromFovRef.current =
      camera instanceof THREE.PerspectiveCamera ? camera.fov : f.studioFov;
    portalDoneRef.current = false;
    if (fadeQuadRef.current) fadeQuadRef.current.visible = false;
    if (fadeMatRef.current) fadeMatRef.current.opacity = 0;
  }, [camera, currentLook]);

  const applyReadyStart = useCallback(() => {
    introDoneRef.current = true;
    glowRef.current = 1;
    liveOverlayOpacityRef.current = 1;
    if (fadeQuadRef.current) fadeQuadRef.current.visible = false;
    if (fadeMatRef.current) fadeMatRef.current.opacity = 0;
    const needsSnap =
      portalMode !== 'pass_through' ||
      props.tier === 'demand' ||
      camera.position.z < 0.2;
    if (needsSnap) {
      const f = framingRef.current;
      applyPose(camera, currentLook, f.studioPos, f.studioLook, f.studioFov);
    }
  }, [portalMode, props.tier, camera, currentLook]);

  useLayoutEffect(() => {
    if (props.subPhase === 'intro') applyIntroStart();
    else if (props.subPhase === 'ready') applyReadyStart();
    else applyPortalStart();
    invalidate();
  }, [
    props.subPhase,
    applyIntroStart,
    applyReadyStart,
    applyPortalStart,
    invalidate,
  ]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 键盘焦点目标变化时在按需档位立即重绘焦点高亮
  useEffect(() => {
    invalidate();
  }, [props.keyboardFocusTarget, invalidate]);

  const applyDeskLights = (level: number) => {
    glowRef.current = level;
    if (lampRef.current) lampRef.current.intensity = 4.5 * level;
    if (screenLightRef.current) {
      screenLightRef.current.intensity =
        (screenHighlighted ? 2.6 : 1.9) * level;
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const f = framingRef.current;
    const onDemand = props.tier === 'demand';
    const instant = portalMode !== 'pass_through';

    finishReducedMotionPhase({
      subPhase: props.subPhase,
      portalMode,
      introDoneRef,
      portalDoneRef,
      onIntroComplete: props.onIntroComplete,
      onPortalComplete: props.onPortalComplete,
    });
    if (props.subPhase === 'intro' && !instant) {
      const level = stepIntroCamera({
        clock: introClockRef.current,
        camera,
        currentLook,
        f,
        onDemand,
        doneRef: introDoneRef,
        onComplete: props.onIntroComplete,
        invalidate,
      });
      applyDeskLights(level);
      return;
    }
    if (props.subPhase === 'portal' && !instant) {
      stepPortalCamera({
        clock: portalClockRef.current,
        camera,
        currentLook,
        fromPos: portalFromPosRef.current,
        fromLook: portalFromLookRef.current,
        fromFov: portalFromFovRef.current,
        aspect,
        useShadows: props.tier === 'full',
        liveOverlayOpacityRef,
        fadeQuad: fadeQuadRef.current,
        fadeMat: fadeMatRef.current,
        portalEdgeEl: props.portalEdgeRef?.current ?? null,
        renderPortalFrame,
        onDemand,
        doneRef: portalDoneRef,
        onComplete: props.onPortalComplete,
        invalidate,
      });
      applyDeskLights(1);
      return;
    }
    if (props.subPhase === 'ready') {
      stepReadyCamera({
        camera,
        currentLook,
        f,
        pointerX: state.pointer.x,
        pointerY: state.pointer.y,
        staticCam: onDemand || instant,
        dt,
      });
    }
    applyDeskLights(1);
  });

  return (
    <group ref={props.deskRootRef}>
      <hemisphereLight args={['#1d2e4a', '#090b10', 0.5]} />
      <pointLight
        ref={lampRef}
        position={[0.78, 0.72, -0.05]}
        color="#ffbe73"
        intensity={4.5}
        distance={5.6}
        decay={1.8}
      />
      <pointLight
        ref={screenLightRef}
        position={[0, 0.36, 0.34]}
        color="#6ec6ff"
        intensity={1.9}
        distance={3.8}
        decay={2}
      />
      <directionalLight
        position={[-1.4, 2.4, -3.2]}
        color="#5b8def"
        intensity={1.15}
      />
      <directionalLight
        position={[1.8, 2.8, 2.2]}
        color="#cbd5e1"
        intensity={0.44}
        castShadow={props.tier === 'full'}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-2.4, 2.4, 2.2, -1.6, 0.5, 10]}
        />
      </directionalLight>

      <DeskStudioProps
        tier={props.tier}
        animate={
          props.tier !== 'demand' && !props.lightweight && !props.reducedMotion
        }
        compactSideScreen={compactSideScreen}
        telemetry={props.telemetry}
        liveFeedTexture={liveFeedTexture}
        overlayTexture={overlayTexture}
        liveOverlayOpacityRef={liveOverlayOpacityRef}
        screenHighlighted={screenHighlighted}
        letterFocused={letterFocused}
        glowRef={glowRef}
        interactive={props.subPhase === 'ready'}
        onScreenHover={setScreenHovered}
        onEnterOffice={props.onEnterOffice}
        onOpenLetter={props.onOpenLetter}
      />

      {/* 穿屏交叉淡化全视口贴片：仅在穿屏阶段挂载，位于相机前方安全距处，与主屏直播画面无缝叠化至实时办公室。 */}
      {portalTexture ? (
        <mesh
          ref={fadeQuadRef}
          visible={false}
          renderOrder={1000}
          frustumCulled={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            ref={fadeMatRef}
            map={portalTexture}
            transparent
            opacity={0}
            depthTest={false}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}
