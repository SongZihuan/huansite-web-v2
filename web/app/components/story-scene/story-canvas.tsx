/**
 * 依赖输入：当前 stage、工位子阶段、业务工位列表、天色光照、操控模式与性能偏好。
 * 目标输出：承载整站单页连续 3D 沉浸体验的单例 R3F Canvas（深夜工位直播钻屏 + 鲜活开放式办公室），
 *   内置自适应降级守卫、软件渲染轻量策略与 WebGL 上下文丢失监听。
 * 任务边界：仅由 story-experience 通过 React.lazy 按需加载，不直接管理页面路由。
 */
import { Environment, Lightformer } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  type MutableRefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { AdaptiveFrameGuard } from '#/components/scene-host/adaptive-guard.tsx';
import { ContextLossWatcher } from '#/components/scene-host/context-loss-watcher.tsx';
import type { StudioTelemetry } from '#/components/studio-scene/index.ts';
import type { Business } from '#/lib/businesses.ts';
import { parseGithubData } from '#/lib/github-data.ts';
import type { OfficeEntrySource } from '#/lib/portal-transition.ts';
import {
  initialCanvasTier,
  type PerformanceTier,
  tierDpr,
  tierUseSoftShadows,
} from '#/lib/scene-performance.ts';
import { isLowEndDevice, readDeviceProfile } from '#/lib/scene-runtime.ts';
import {
  type CameraPresetId,
  type OfficeInteractablePoint,
  resolveOfficeDesks,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryQualityPreference,
  type StoryStage,
  type WalkInput,
} from '#/lib/story-office-layout.ts';
import { computeOfficeLighting } from '#/lib/story-time.ts';
import { computeStudioFraming } from '#/lib/studio-framing.ts';
import githubRaw from '#github-stats' with { type: 'json' };
import type { DeskFocusTarget } from './desk-sr-actions.ts';
import { PointerGestureGuard } from './pointer-guard.tsx';
import { type DeskSubPhase, StoryDeskScene } from './story-desk-scene.tsx';
import { StoryOfficeScene } from './story-office-scene.tsx';

const defaultGithubData = parseGithubData(githubRaw);
const defaultGithubContributions = defaultGithubData.contributions;
const defaultTotalStars = defaultGithubData.totalStars ?? null;
const DESK_BG_HEX = '#050811';

/** 统一管理主场景的背景与雾效，避免工位与办公室共用 Canvas 切换时相互覆盖或卸载置空。 */
function SceneAtmosphere(props: { isDesk: boolean; officeFogColor: string }) {
  const scene = useThree((state) => state.scene);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

  const deskFraming = useMemo(
    () => computeStudioFraming(size.width, size.height),
    [size.width, size.height],
  );
  const deskBg = useMemo(() => new THREE.Color(DESK_BG_HEX), []);
  const deskFog = useMemo(
    () => new THREE.Fog(DESK_BG_HEX, deskFraming.fogNear, deskFraming.fogFar),
    [deskFraming.fogNear, deskFraming.fogFar],
  );
  const officeBg = useMemo(
    () => new THREE.Color(props.officeFogColor),
    [props.officeFogColor],
  );
  const officeFog = useMemo(
    () => new THREE.Fog(props.officeFogColor, 26, 62),
    [props.officeFogColor],
  );

  useLayoutEffect(() => {
    scene.background = props.isDesk ? deskBg : officeBg;
    scene.fog = props.isDesk ? deskFog : officeFog;
    invalidate();
  }, [props.isDesk, deskBg, deskFog, officeBg, officeFog, scene, invalidate]);

  return null;
}

function DemandBridge(props: { tier: PerformanceTier; wakeSignal: number }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (props.tier === 'demand' && props.wakeSignal >= 0) invalidate();
  }, [props.tier, props.wakeSignal, invalidate]);
  return null;
}

/** 监听首帧渲染并等待浏览器完成该帧绘制后再回调，避免静态入口到 3D 出现黑屏闪切。 */
function FirstFrameWatcher(props: { onFirstFrame?: () => void }) {
  const reportedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const invalidate = useThree((state) => state.invalidate);
  const onFirstFrameRef = useRef(props.onFirstFrame);
  onFirstFrameRef.current = props.onFirstFrame;

  useEffect(() => {
    invalidate();
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [invalidate]);

  useFrame(() => {
    if (reportedRef.current) return;
    reportedRef.current = true;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      onFirstFrameRef.current?.();
    });
  });

  return null;
}

function resolveInitialTier(
  quality: StoryQualityPreference,
  majorCaveat: boolean,
): PerformanceTier {
  if (majorCaveat) return 'demand';
  if (quality === 'low') return 'demand';
  if (quality === 'high') return 'full';
  return initialCanvasTier(false, isLowEndDevice(readDeviceProfile()));
}

export type StoryCanvasProps = {
  readonly active: boolean;
  readonly majorCaveat: boolean;
  readonly quality: StoryQualityPreference;
  readonly stage: StoryStage;
  readonly deskSubPhase: DeskSubPhase;
  readonly officeEntrySource: OfficeEntrySource;
  readonly deskFocusTarget?: DeskFocusTarget;
  readonly businesses: readonly Business[];
  readonly localHours: number;
  readonly telemetry?: Partial<StudioTelemetry>;
  readonly controlMode: StoryControlMode;
  readonly cameraPreset: CameraPresetId;
  readonly focus: StoryInteractTarget | null;
  readonly isTouch: boolean;
  readonly reducedMotion?: boolean;
  readonly wakeSignal: number;
  readonly walkInputRef: MutableRefObject<WalkInput>;
  readonly worldTagAnchorRef?: MutableRefObject<HTMLElement | null>;
  readonly projectsScreenRef?: MutableRefObject<HTMLElement | null>;
  readonly portalEdgeRef?: MutableRefObject<HTMLDivElement | null>;
  readonly onProjectsMonitorInteractiveChange?: (interactive: boolean) => void;
  readonly onIntroComplete: () => void;
  readonly onEnterOffice: () => void;
  readonly onPortalComplete: () => void;
  readonly onInteractTrigger: (target: StoryInteractTarget) => void;
  readonly onNearbyChange: (item: OfficeInteractablePoint | null) => void;
  readonly onHoverTargetChange?: (item: OfficeInteractablePoint | null) => void;
  readonly onTierChange?: (tier: PerformanceTier) => void;
  readonly onFirstFrame?: () => void;
  readonly onContextLost: () => void;
};

export default function StoryCanvas(props: StoryCanvasProps) {
  const [tier, setTier] = useState<PerformanceTier>(() =>
    resolveInitialTier(props.quality, props.majorCaveat),
  );

  useEffect(() => {
    setTier(resolveInitialTier(props.quality, props.majorCaveat));
  }, [props.quality, props.majorCaveat]);

  useEffect(() => {
    props.onTierChange?.(tier);
  }, [tier, props.onTierChange]);

  const desks = useMemo(
    () => resolveOfficeDesks(props.businesses),
    [props.businesses],
  );
  const lighting = useMemo(
    () => computeOfficeLighting(props.localHours),
    [props.localHours],
  );
  const telemetry = useMemo<StudioTelemetry>(
    () => ({
      contributions:
        props.telemetry?.contributions !== undefined
          ? props.telemetry.contributions
          : defaultGithubContributions,
      totalStars:
        props.telemetry?.totalStars !== undefined
          ? props.telemetry.totalStars
          : defaultTotalStars,
    }),
    [props.telemetry],
  );

  const deskRootRef = useRef<THREE.Group | null>(null);
  const officeRootRef = useRef<THREE.Group | null>(null);
  const isDeskStage = props.stage === 'desk';
  const onDemand = tier === 'demand';
  const frameloop = !props.active ? 'never' : onDemand ? 'demand' : 'always';
  const enableShadows = tierUseSoftShadows(tier);

  return (
    <Canvas
      shadows={enableShadows ? 'percentage' : false}
      dpr={tierDpr(tier, props.majorCaveat)}
      frameloop={frameloop}
      camera={{ position: [0, 1.5, 4.5], fov: 42, near: 0.1, far: 140 }}
      style={{ touchAction: 'none' }}
      gl={{
        antialias: tier === 'full',
        powerPreference: 'high-performance',
      }}
    >
      <SceneAtmosphere
        isDesk={isDeskStage}
        officeFogColor={lighting.fogColor}
      />
      <PointerGestureGuard>
        {tier === 'full' ? (
          <Environment resolution={128}>
            <Lightformer
              form="rect"
              intensity={1.5}
              color="#ffffff"
              position={[0, 5, 4]}
              scale={[10, 2.5, 1]}
            />
            <Lightformer
              form="rect"
              intensity={1.2}
              color="#ffe5be"
              position={[5, 3, -2]}
              scale={[5, 3, 1]}
            />
            <Lightformer
              form="ring"
              intensity={0.85}
              color="#7dd3fc"
              position={[-5, 4, -4]}
              scale={6}
            />
          </Environment>
        ) : null}

        {/* 办公室场景常驻 Canvas：在工位阶段复用于主屏直播与穿屏交叉淡化，切入办公室时零重建零卡顿。 */}
        <StoryOfficeScene
          active={!isDeskStage}
          entrySource={props.officeEntrySource}
          rootRef={officeRootRef}
          attachAtmosphere={false}
          stage={isDeskStage ? 'office' : props.stage}
          desks={desks}
          lighting={lighting}
          contributions={telemetry.contributions}
          tier={tier}
          lightweight={props.majorCaveat}
          reducedMotion={Boolean(props.reducedMotion)}
          controlMode={props.controlMode}
          cameraPreset={props.cameraPreset}
          focus={props.focus}
          isTouch={props.isTouch}
          walkInputRef={props.walkInputRef}
          worldTagAnchorRef={props.worldTagAnchorRef}
          projectsScreenRef={props.projectsScreenRef}
          onProjectsMonitorInteractiveChange={
            props.onProjectsMonitorInteractiveChange
          }
          onInteractTrigger={props.onInteractTrigger}
          onNearbyChange={props.onNearbyChange}
          onHoverTargetChange={props.onHoverTargetChange}
        />

        {isDeskStage ? (
          <StoryDeskScene
            deskRootRef={deskRootRef}
            officeRootRef={officeRootRef}
            portalEdgeRef={props.portalEdgeRef}
            subPhase={props.deskSubPhase}
            tier={tier}
            lightweight={props.majorCaveat}
            reducedMotion={Boolean(props.reducedMotion)}
            isTouch={props.isTouch}
            keyboardFocusTarget={props.deskFocusTarget}
            telemetry={telemetry}
            lighting={lighting}
            onIntroComplete={props.onIntroComplete}
            onEnterOffice={props.onEnterOffice}
            onPortalComplete={props.onPortalComplete}
            onOpenLetter={() => props.onInteractTrigger('letter')}
          />
        ) : null}

        <ContextLossWatcher onLost={props.onContextLost} />
        <FirstFrameWatcher onFirstFrame={props.onFirstFrame} />
        <DemandBridge tier={tier} wakeSignal={props.wakeSignal} />
        <AdaptiveFrameGuard
          active={props.active}
          tier={tier}
          majorCaveat={props.majorCaveat}
          onTierChange={setTier}
        />
      </PointerGestureGuard>
    </Canvas>
  );
}
