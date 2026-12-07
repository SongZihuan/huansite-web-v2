/**
 * 依赖输入：外部受控的 stage、业务列表、遥测数据、聚焦目标、操控模式与画质偏好，以及事件回调。
 * 目标输出：整站单页连续 3D 沉浸体验受控壳层（深夜工位直播钻屏 → 开放式办公室 → 前台对话 / 项目电脑），
 *   内含键盘/摇杆操控、近距 E 提示、固定机位切换、软件渲染降级与静态降级封面。
 * 任务边界：不直接导入 Three.js，通过 React.lazy 懒加载 StoryCanvas；不绘制业务 2D 浮层，只发回调事件。
 */
import {
  lazy,
  type MutableRefObject,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  SceneErrorBoundary,
  useSceneCapability,
  useViewportActive,
} from '#/components/scene-host/index.ts';
import type { StudioTelemetry } from '#/components/studio-scene/index.ts';
import type { Business } from '#/lib/businesses.ts';
import type { Contributions } from '#/lib/github-data.ts';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import type { XFollowers } from '#/lib/social.ts';
import {
  type CameraPresetId,
  type NearbyInteractable,
  type OfficeInteractablePoint,
  resolveOfficeDesks,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryQualityPreference,
  type StoryStage,
  type WalkInput,
} from '#/lib/story-office-layout.ts';
import { computeOfficeLighting, currentLocalHours } from '#/lib/story-time.ts';
import type { DeskSubPhase } from './story-desk-scene.tsx';
import { StoryJoystick } from './story-joystick.tsx';
import { text } from './text.ts';

const LazyStoryCanvas = lazy(() => import('./story-canvas.tsx'));

const WALK_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const CAMERA_PRESET_IDS: readonly CameraPresetId[] = [
  'overview',
  'desks',
  'reception',
];

function computeKeyWalkInput(keys: ReadonlySet<string>): WalkInput {
  const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
  const back = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
  const fwd = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
  return { moveX: right - left, moveZ: back - fwd };
}

function isEditableElement(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  );
}

function isButtonOrLink(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return el?.tagName === 'A' || el?.tagName === 'BUTTON';
}

function labelForInteractable(point: OfficeInteractablePoint): string {
  if (point.businessName) return point.businessName;
  const key = point.id as keyof typeof text.interactLabels;
  return text.interactLabels[key] ?? point.id;
}

function toNearby(
  point: OfficeInteractablePoint | null,
): NearbyInteractable | null {
  if (!point) return null;
  return {
    id: point.id,
    kind: point.kind,
    label: labelForInteractable(point),
  };
}

/** 无 WebGL、减少动态偏好或 3D 出错时的默认静态入口封面（外部也可通过 fallback prop 覆盖）。 */
export function StoryStaticFallback(props: {
  readonly businesses: readonly Business[];
  readonly onStageRequest?: (stage: StoryStage) => void;
  readonly onInteract?: (target: StoryInteractTarget) => void;
}) {
  return (
    <section className="story-fallback" aria-label={text.sceneLabel}>
      <div className="story-fallback-grid" aria-hidden="true" />
      <div className="story-fallback-inner">
        <p className="story-fallback-kicker">{text.fallback.kicker}</p>
        <h2 className="story-fallback-title">{text.fallback.title}</h2>
        <div className="story-fallback-actions">
          <button
            type="button"
            className="story-btn story-btn--primary"
            onClick={() => props.onInteract?.('letter')}
          >
            {text.fallback.openLetter}
          </button>
          <button
            type="button"
            className="story-btn"
            onClick={() => props.onStageRequest?.('office')}
          >
            {text.fallback.enterOffice}
          </button>
          <button
            type="button"
            className="story-btn"
            onClick={() => props.onStageRequest?.('chat')}
          >
            {text.fallback.openChat}
          </button>
          <button
            type="button"
            className="story-btn"
            onClick={() => props.onStageRequest?.('projects')}
          >
            {text.fallback.openProjects}
          </button>
        </div>
        <div className="story-fallback-cards">
          {props.businesses.map((biz) => (
            <button
              key={biz.id}
              type="button"
              className="story-fallback-card"
              onClick={() => props.onInteract?.(`business:${biz.id}`)}
            >
              <strong>{biz.name}</strong>
              <span>{biz.tagline}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function useLocalHours(overrideHours?: number): number {
  const [hours, setHours] = useState<number>(
    () => overrideHours ?? currentLocalHours(),
  );
  useEffect(() => {
    if (overrideHours !== undefined) {
      setHours(overrideHours);
      return;
    }
    setHours(currentLocalHours());
    const id = window.setInterval(() => {
      setHours(currentLocalHours());
    }, 60_000);
    return () => window.clearInterval(id);
  }, [overrideHours]);
  return hours;
}

function useCoarsePointer(): boolean {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.('(pointer: coarse)');
    const sync = () => setTouch(query?.matches ?? false);
    sync();
    query?.addEventListener?.('change', sync);
    return () => query?.removeEventListener?.('change', sync);
  }, []);
  return touch;
}

type KeyboardBridgeParams = {
  readonly enabled: boolean;
  readonly stage: StoryStage;
  readonly deskSubPhase: DeskSubPhase;
  readonly controlMode: StoryControlMode;
  readonly focus: StoryInteractTarget | null;
  readonly nearby: NearbyInteractable | null;
  readonly pressedKeysRef: MutableRefObject<Set<string>>;
  readonly onSyncKeys: () => void;
  readonly onSkipIntro: () => void;
  readonly onStartPortal: () => void;
  readonly onInteractTrigger: (target: StoryInteractTarget) => void;
  readonly onEscape: () => void;
};

function handleDeskKeyDown(
  event: KeyboardEvent,
  p: KeyboardBridgeParams,
): void {
  if (
    p.deskSubPhase === 'intro' &&
    event.key !== 'Tab' &&
    event.key !== 'Shift'
  ) {
    event.preventDefault();
    p.onSkipIntro();
    return;
  }
  if (
    p.deskSubPhase === 'ready' &&
    !isButtonOrLink(event.target) &&
    (event.key === 'Enter' || event.code === 'Space')
  ) {
    event.preventDefault();
    p.onStartPortal();
  }
}

function handleOfficeKeyDown(
  event: KeyboardEvent,
  p: KeyboardBridgeParams,
): void {
  if (event.key === 'Escape' && p.focus) {
    event.preventDefault();
    p.onEscape();
    return;
  }
  if (p.controlMode !== 'free') return;
  if (event.code === 'KeyE' && p.nearby) {
    event.preventDefault();
    p.onInteractTrigger(p.nearby.id);
    return;
  }
  if (!WALK_KEYS.has(event.code)) return;
  if (event.code.startsWith('Arrow')) event.preventDefault();
  p.pressedKeysRef.current.add(event.code);
  p.onSyncKeys();
}

function dispatchStoryKeyDown(
  event: KeyboardEvent,
  p: KeyboardBridgeParams,
): void {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (isEditableElement(event.target)) return;
  if (p.stage === 'desk') {
    handleDeskKeyDown(event, p);
    return;
  }
  if (p.stage === 'chat' || p.stage === 'projects') {
    if (event.key === 'Escape') {
      event.preventDefault();
      p.onEscape();
    }
    return;
  }
  handleOfficeKeyDown(event, p);
}

function useStoryKeyboard(p: KeyboardBridgeParams): void {
  useEffect(() => {
    if (!p.enabled) return;
    const onKeyDown = (event: KeyboardEvent) => dispatchStoryKeyDown(event, p);
    const onKeyUp = (event: KeyboardEvent) => {
      if (p.pressedKeysRef.current.delete(event.code)) p.onSyncKeys();
    };
    const onBlur = () => {
      p.pressedKeysRef.current.clear();
      p.onSyncKeys();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [p]);
}

function resolveIntroHint(lightweight: boolean, isTouch: boolean): string {
  if (lightweight) {
    return isTouch ? text.introHintLiteTouch : text.introHintLite;
  }
  return isTouch ? text.introHintTouch : text.introHint;
}

function DeskHudOverlay(props: {
  subPhase: DeskSubPhase;
  lightweight: boolean;
  isTouch: boolean;
  onSkipIntro: () => void;
  onStartPortal: () => void;
  onOpenLetter: () => void;
}) {
  if (props.subPhase === 'intro') {
    return (
      <div className="story-intro-overlay">
        <p className="story-kicker">{text.introKicker}</p>
        <div className="story-intro-actions">
          <button
            type="button"
            className="story-btn story-btn--ghost"
            onClick={props.onSkipIntro}
          >
            {props.lightweight ? text.introEnterLite : text.introSkip}
          </button>
          <span className="story-hint-inline">
            {resolveIntroHint(props.lightweight, props.isTouch)}
          </span>
        </div>
      </div>
    );
  }
  if (props.subPhase === 'portal') {
    return (
      <div
        className={
          props.lightweight
            ? 'story-portal-veil story-portal-veil--lite'
            : 'story-portal-veil'
        }
        aria-live="polite"
      >
        <div className="story-portal-ring" aria-hidden="true" />
        <p className="story-portal-label">{text.deskPortalLabel}</p>
      </div>
    );
  }
  return (
    <div className="story-desk-bar">
      <button
        type="button"
        className="story-btn story-btn--primary"
        onClick={props.onStartPortal}
      >
        {props.isTouch ? text.deskEnterPromptTouch : text.deskEnterPrompt}
      </button>
      <button
        type="button"
        className="story-btn story-btn--amber"
        onClick={props.onOpenLetter}
      >
        {text.deskLetterHint}
      </button>
    </div>
  );
}

function resolveControlsHint(
  controlMode: StoryControlMode,
  isTouch: boolean,
): string {
  if (controlMode === 'fixed') {
    return isTouch ? text.controlsFixedTouch : text.controlsFixedDesktop;
  }
  return isTouch ? text.controlsTouch : text.controlsDesktop;
}

function InteractPromptButton(props: {
  nearby: NearbyInteractable;
  isTouch: boolean;
  onInteract: (target: StoryInteractTarget) => void;
}) {
  return (
    <button
      type="button"
      className="story-interact-prompt"
      aria-live="polite"
      onClick={() => props.onInteract(props.nearby.id)}
    >
      <span className="story-interact-key" aria-hidden="true">
        {props.isTouch ? '●' : 'E'}
      </span>
      <span className="story-interact-text">
        {props.isTouch ? text.promptTouchPrefix : text.promptKeyPrefix}{' '}
        <strong>{props.nearby.label}</strong>
      </span>
    </button>
  );
}

function OfficeHudOverlay(props: {
  controlMode: StoryControlMode;
  cameraPreset: CameraPresetId;
  nearby: NearbyInteractable | null;
  hideBuiltInPrompt: boolean;
  isTouch: boolean;
  onPresetChange: (preset: CameraPresetId) => void;
  onInteract: (target: StoryInteractTarget) => void;
  onJoystickChange: (mx: number, mz: number) => void;
}) {
  return (
    <>
      {props.controlMode === 'free' ? (
        <StoryJoystick onChange={props.onJoystickChange} />
      ) : (
        <fieldset
          className="story-preset-bar"
          aria-label={text.cameraPresetsGroupLabel}
        >
          {CAMERA_PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={
                props.cameraPreset === id
                  ? 'story-preset-btn story-preset-btn--active'
                  : 'story-preset-btn'
              }
              aria-pressed={props.cameraPreset === id}
              onClick={() => props.onPresetChange(id)}
            >
              {text.cameraPresets[id]}
            </button>
          ))}
        </fieldset>
      )}

      {!props.hideBuiltInPrompt && props.nearby ? (
        <InteractPromptButton
          nearby={props.nearby}
          isTouch={props.isTouch}
          onInteract={props.onInteract}
        />
      ) : null}

      <div className="story-controls-hint" aria-hidden="true">
        {resolveControlsHint(props.controlMode, props.isTouch)}
      </div>
    </>
  );
}

export type StoryExperienceProps = {
  readonly stage: StoryStage;
  readonly businesses: readonly Business[];
  readonly contributions: Contributions | null;
  readonly xFollowers: XFollowers | null;
  readonly onStageRequest?: (stage: StoryStage) => void;
  readonly onInteract?: (target: StoryInteractTarget) => void;
  readonly focus?: StoryInteractTarget | null;
  readonly controlMode?: StoryControlMode;
  readonly quality?: StoryQualityPreference;
  readonly onNearbyChange?: (nearby: NearbyInteractable | null) => void;
  readonly hideBuiltInPrompt?: boolean;
  readonly timeOverrideHours?: number;
  readonly fallback?: ReactNode;
  readonly onFallbackChange?: (isFallback: boolean) => void;
};

export function StoryExperience(props: StoryExperienceProps) {
  const {
    stage,
    businesses,
    contributions,
    xFollowers,
    onStageRequest,
    onInteract,
    focus = null,
    controlMode,
    quality = 'auto',
    onNearbyChange,
    hideBuiltInPrompt = false,
    timeOverrideHours,
    fallback,
    onFallbackChange,
  } = props;

  const [stageNode, setStageNode] = useState<HTMLElement | null>(null);
  const stageRef = useMemo(() => ({ current: stageNode }), [stageNode]);
  const { canRender, majorCaveat } = useSceneCapability();
  const active = useViewportActive(stageRef, false);
  const isTouch = useCoarsePointer();

  const [sceneFailed, setSceneFailed] = useState(false);
  const handleSceneFailure = useCallback(() => setSceneFailed(true), []);
  const sceneOn = canRender && !sceneFailed;

  useEffect(() => {
    onFallbackChange?.(!sceneOn);
  }, [sceneOn, onFallbackChange]);

  const [deskSubPhase, setDeskSubPhase] = useState<DeskSubPhase>(() =>
    stage === 'desk' ? 'intro' : 'ready',
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [nearby, setNearby] = useState<NearbyInteractable | null>(null);
  const [wakeSignal, setWakeSignal] = useState(0);
  const [runtimeTier, setRuntimeTier] = useState<PerformanceTier>('full');

  const effectiveControlMode: StoryControlMode =
    controlMode ?? (quality === 'low' || majorCaveat ? 'fixed' : 'free');

  const desks = useMemo(() => resolveOfficeDesks(businesses), [businesses]);
  const localHours = useLocalHours(timeOverrideHours);
  const lighting = useMemo(
    () => computeOfficeLighting(localHours),
    [localHours],
  );
  const telemetry = useMemo<StudioTelemetry>(
    () => ({ contributions, xFollowers }),
    [contributions, xFollowers],
  );

  // stage 切回 desk 时不再重复播放开场动画；离开 desk 时退出 portal 状态。
  useEffect(() => {
    if (stage !== 'desk') {
      setDeskSubPhase('ready');
    }
    setWakeSignal((n) => n + 1);
  }, [stage]);

  // 软件渲染钻屏使用 520ms 短过渡后发出进入办公室请求。
  useEffect(() => {
    if (!majorCaveat || stage !== 'desk' || deskSubPhase !== 'portal') return;
    const id = window.setTimeout(() => {
      onStageRequest?.('office');
    }, 520);
    return () => window.clearTimeout(id);
  }, [majorCaveat, stage, deskSubPhase, onStageRequest]);

  const walkInputRef = useRef<WalkInput>({ moveX: 0, moveZ: 0 });
  const keyInputRef = useRef<WalkInput>({ moveX: 0, moveZ: 0 });
  const joyInputRef = useRef<WalkInput>({ moveX: 0, moveZ: 0 });
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const syncWalkInput = useCallback(() => {
    const j = joyInputRef.current;
    walkInputRef.current =
      Math.hypot(j.moveX, j.moveZ) > 0.05 ? j : keyInputRef.current;
    setWakeSignal((n) => n + 1);
  }, []);

  const syncKeys = useCallback(() => {
    keyInputRef.current = computeKeyWalkInput(pressedKeysRef.current);
    syncWalkInput();
  }, [syncWalkInput]);

  const handleJoystickChange = useCallback(
    (moveX: number, moveZ: number) => {
      joyInputRef.current = { moveX, moveZ };
      syncWalkInput();
    },
    [syncWalkInput],
  );

  const handleSkipIntro = useCallback(() => {
    setDeskSubPhase((prev) => (prev === 'intro' ? 'ready' : prev));
  }, []);

  const handleStartPortal = useCallback(() => {
    setDeskSubPhase((prev) => (prev === 'ready' ? 'portal' : prev));
  }, []);

  const handlePortalComplete = useCallback(() => {
    onStageRequest?.('office');
  }, [onStageRequest]);

  const handleInteractTrigger = useCallback(
    (target: StoryInteractTarget) => {
      onInteract?.(target);
      if (target === 'frontdesk') onStageRequest?.('chat');
      if (target === 'computer') onStageRequest?.('projects');
    },
    [onInteract, onStageRequest],
  );

  const handleNearbyPoint = useCallback(
    (point: OfficeInteractablePoint | null) => {
      const next = toNearby(point);
      setNearby(next);
      onNearbyChange?.(next);
    },
    [onNearbyChange],
  );

  const handleEscape = useCallback(() => {
    onStageRequest?.('office');
  }, [onStageRequest]);

  useStoryKeyboard({
    enabled: sceneOn,
    stage,
    deskSubPhase,
    controlMode: effectiveControlMode,
    focus,
    nearby,
    pressedKeysRef,
    onSyncKeys: syncKeys,
    onSkipIntro: handleSkipIntro,
    onStartPortal: handleStartPortal,
    onInteractTrigger: handleInteractTrigger,
    onEscape: handleEscape,
  });

  if (!sceneOn) {
    return (
      <>
        {fallback ?? (
          <StoryStaticFallback
            businesses={businesses}
            onStageRequest={onStageRequest}
            onInteract={onInteract}
          />
        )}
      </>
    );
  }

  return (
    <section
      ref={setStageNode}
      className={`story-stage story-stage--${stage}`}
      data-stage={stage}
      data-control-mode={effectiveControlMode}
      data-tier={runtimeTier}
      data-time-phase={lighting.phase}
      aria-label={text.sceneLabel}
    >
      <div
        className="story-canvas-layer"
        role="img"
        aria-label={text.sceneLabel}
        onPointerDown={
          stage === 'desk' && deskSubPhase === 'intro'
            ? handleSkipIntro
            : undefined
        }
      >
        <SceneErrorBoundary fallback={null} onError={handleSceneFailure}>
          <Suspense fallback={null}>
            <LazyStoryCanvas
              active={active}
              majorCaveat={majorCaveat}
              quality={quality}
              stage={stage}
              deskSubPhase={deskSubPhase}
              desks={desks}
              lighting={lighting}
              telemetry={telemetry}
              controlMode={effectiveControlMode}
              cameraPreset={cameraPreset}
              focus={focus}
              isTouch={isTouch}
              wakeSignal={wakeSignal}
              walkInputRef={walkInputRef}
              onIntroComplete={handleSkipIntro}
              onEnterOffice={handleStartPortal}
              onPortalComplete={handlePortalComplete}
              onInteractTrigger={handleInteractTrigger}
              onNearbyChange={handleNearbyPoint}
              onTierChange={setRuntimeTier}
              onContextLost={handleSceneFailure}
            />
          </Suspense>
        </SceneErrorBoundary>
      </div>

      {stage === 'desk' ? (
        <DeskHudOverlay
          subPhase={deskSubPhase}
          lightweight={majorCaveat}
          isTouch={isTouch}
          onSkipIntro={handleSkipIntro}
          onStartPortal={handleStartPortal}
          onOpenLetter={() => handleInteractTrigger('letter')}
        />
      ) : null}

      {stage === 'office' ? (
        <OfficeHudOverlay
          controlMode={effectiveControlMode}
          cameraPreset={cameraPreset}
          nearby={nearby}
          hideBuiltInPrompt={hideBuiltInPrompt}
          isTouch={isTouch}
          onPresetChange={(p) => {
            setCameraPreset(p);
            setWakeSignal((n) => n + 1);
          }}
          onInteract={handleInteractTrigger}
          onJoystickChange={handleJoystickChange}
        />
      ) : null}
    </section>
  );
}
