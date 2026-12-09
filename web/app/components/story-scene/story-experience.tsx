/**
 * 依赖输入：外部受控的 stage、业务列表、遥测数据、聚焦目标、操控模式与画质偏好，以及事件回调。
 * 目标输出：整站单页连续 3D 体验的受控壳层（深夜工位直播钻屏 → 开放式办公室 → 前台对话 / 项目电脑），
 *   内含键盘/摇杆操控、近距 E 提示、固定机位切换与软件渲染降级；不能渲染 3D 时显示调用方给的 fallback。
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
import {
  isLowEndDevice,
  prefersReducedMotion,
  readDeviceProfile,
} from '#/lib/scene-runtime.ts';
import type { XFollowers } from '#/lib/social.ts';
import type {
  CameraPresetId,
  NearbyInteractable,
  StoryControlMode,
  StoryInteractTarget,
  StoryQualityPreference,
  StoryStage,
  WalkInput,
} from '#/lib/story-discoverables.ts';
import type { OfficeInteractablePoint } from '#/lib/story-office-layout.ts';
import {
  GESTURE_HINT_STORAGE_KEY,
  hasSeenGestureHint,
} from '#/lib/story-progress.ts';
import {
  classifyTimeOfDay,
  currentLocalHours,
} from '#/lib/story-time-phase.ts';
import { type DeskFocusTarget, DeskSrActions } from './desk-sr-actions.ts';
import type { DeskSubPhase } from './story-desk-scene.tsx';
import { StoryExperienceLayers } from './story-experience-layers.ts';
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

/** 低档设备（少核、小内存或小屏触屏）默认进入固定镜头点选模式。 */
function useLowEndDevice(): boolean {
  const [lowEnd, setLowEnd] = useState(false);
  useEffect(() => setLowEnd(isLowEndDevice(readDeviceProfile())), []);
  return lowEnd;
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
    // 焦点在链接或按钮上时照常激活它，只顺带跳过开场。
    if (!isButtonOrLink(event.target)) event.preventDefault();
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
  // 参数每次渲染都是新对象，放进 ref，监听只随 enabled 注册一次。
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    if (!p.enabled) return;
    const onKeyDown = (event: KeyboardEvent) =>
      dispatchStoryKeyDown(event, latest.current);
    const onKeyUp = (event: KeyboardEvent) => {
      if (latest.current.pressedKeysRef.current.delete(event.code)) {
        latest.current.onSyncKeys();
      }
    };
    const onBlur = () => {
      latest.current.pressedKeysRef.current.clear();
      latest.current.onSyncKeys();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [p.enabled]);
}

function useReducedMotionFlag(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query?.matches ?? prefersReducedMotion());
    sync();
    query?.addEventListener?.('change', sync);
    return () => query?.removeEventListener?.('change', sync);
  }, []);
  return reduced;
}

function readGestureSeen(): boolean {
  try {
    return hasSeenGestureHint(
      window.localStorage.getItem(GESTURE_HINT_STORAGE_KEY),
    );
  } catch {
    return false;
  }
}

function markGestureSeen(): void {
  try {
    window.localStorage.setItem(GESTURE_HINT_STORAGE_KEY, '1');
  } catch {
    // 隐私模式无法写入时忽略。
  }
}

function resolveEffectiveControlMode(
  controlMode: StoryControlMode | undefined,
  quality: StoryQualityPreference,
  majorCaveat: boolean,
  lowEnd: boolean,
): StoryControlMode {
  if (controlMode) return controlMode;
  return quality === 'low' || majorCaveat || lowEnd ? 'fixed' : 'free';
}

function useWalkInputBridge(onWake: () => void) {
  const walkInputRef = useRef<WalkInput>({ moveX: 0, moveZ: 0 });
  const keyInputRef = useRef<WalkInput>({ moveX: 0, moveZ: 0 });
  const joyInputRef = useRef<WalkInput>({ moveX: 0, moveZ: 0 });
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const syncWalkInput = useCallback(() => {
    const j = joyInputRef.current;
    walkInputRef.current =
      Math.hypot(j.moveX, j.moveZ) > 0.05 ? j : keyInputRef.current;
    onWake();
  }, [onWake]);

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

  return { walkInputRef, pressedKeysRef, syncKeys, handleJoystickChange };
}

function useFallbackSettled(sceneLive: boolean): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!sceneLive) {
      setSettled(false);
      return;
    }
    if (prefersReducedMotion()) {
      setSettled(true);
      return;
    }
    const id = window.setTimeout(() => setSettled(true), 420);
    return () => window.clearTimeout(id);
  }, [sceneLive]);
  return settled;
}

function useWorldTagFade(
  activeTagId: StoryInteractTarget | null,
  pinned: boolean,
): boolean {
  const [faded, setFaded] = useState(false);
  useEffect(() => {
    setFaded(false);
    if (!activeTagId || pinned) return;
    const id = window.setTimeout(() => setFaded(true), 3500);
    return () => window.clearTimeout(id);
  }, [activeTagId, pinned]);
  return faded && !pinned;
}

function useFirstVisitGestureHint(
  active: boolean,
  reducedMotion: boolean,
): 'hidden' | 'visible' | 'fading' {
  const [phase, setPhase] = useState<'hidden' | 'visible' | 'fading'>('hidden');
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (!active || triggeredRef.current) return;
    triggeredRef.current = true;
    if (readGestureSeen()) return;
    markGestureSeen();
    setPhase('visible');
  }, [active]);

  useEffect(() => {
    if (phase !== 'visible') return;
    if (reducedMotion) {
      const hideId = window.setTimeout(() => setPhase('hidden'), 3500);
      return () => window.clearTimeout(hideId);
    }
    const fadeId = window.setTimeout(() => setPhase('fading'), 3400);
    const hideId = window.setTimeout(() => setPhase('hidden'), 3950);
    return () => {
      window.clearTimeout(fadeId);
      window.clearTimeout(hideId);
    };
  }, [phase, reducedMotion]);

  return phase;
}

function DeskHudOverlay(props: {
  subPhase: DeskSubPhase;
  lightweight: boolean;
  onSkipIntro: () => void;
  onStartPortal: () => void;
  onOpenLetter: () => void;
  onDeskFocusChange: (target: DeskFocusTarget) => void;
}) {
  if (props.subPhase === 'intro') {
    return (
      <div className="story-intro-overlay">
        <div className="story-intro-actions">
          <button
            type="button"
            className="story-intro-skip"
            aria-label={text.introSkipAria}
            onClick={props.onSkipIntro}
          >
            {text.introSkip}
          </button>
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
    <DeskSrActions
      onStartPortal={props.onStartPortal}
      onOpenLetter={props.onOpenLetter}
      onFocusChange={props.onDeskFocusChange}
    />
  );
}

function GestureHintOverlay(props: {
  phase: 'hidden' | 'visible' | 'fading';
  controlMode: StoryControlMode;
  isTouch: boolean;
}) {
  if (props.phase === 'hidden') return null;
  const secondHint =
    props.controlMode === 'free'
      ? props.isTouch
        ? text.gestureWalkTouch
        : text.gestureWalkDesktop
      : props.isTouch
        ? text.gestureInteractTouch
        : text.gestureInteractDesktop;

  return (
    <div
      className={
        props.phase === 'fading'
          ? 'story-gesture-hint story-gesture-hint--fading'
          : 'story-gesture-hint'
      }
      role="status"
      aria-live="polite"
    >
      <span className="story-gesture-item">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="story-gesture-ico"
        >
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4.5 12a7.5 7.5 0 0 1 13.4-4.6M19.5 4.5v3.5h-3.5M19.5 12a7.5 7.5 0 0 1-13.4 4.6M4.5 19.5V16H8"
          />
        </svg>
        <span>{text.gestureRotate}</span>
      </span>
      <span className="story-gesture-item">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="story-gesture-ico"
        >
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 4.5v3M7.2 7.2l2.1 2.1M16.8 7.2l-2.1 2.1M12 11a2.5 2.5 0 0 1 2.5 2.5V19h-5v-5.5A2.5 2.5 0 0 1 12 11Z"
          />
        </svg>
        <span>{secondHint}</span>
      </span>
    </div>
  );
}

function WorldTagButton(props: {
  target: NearbyInteractable;
  anchorRef: MutableRefObject<HTMLElement | null>;
  faded: boolean;
  onPinChange: (pinned: boolean) => void;
  onInteract: (target: StoryInteractTarget) => void;
}) {
  return (
    <button
      ref={(el) => {
        props.anchorRef.current = el;
      }}
      type="button"
      className={
        props.faded
          ? 'story-world-tag story-world-tag--faded'
          : 'story-world-tag'
      }
      aria-label={`${text.interactActionPrefix} ${props.target.label}`}
      onFocus={() => props.onPinChange(true)}
      onBlur={() => props.onPinChange(false)}
      onMouseEnter={() => props.onPinChange(true)}
      onMouseLeave={() => props.onPinChange(false)}
      onClick={() => props.onInteract(props.target.id)}
    >
      <span className="story-world-tag-dot" aria-hidden="true" />
      <span>{props.target.label}</span>
    </button>
  );
}

function OfficeHudOverlay(props: {
  controlMode: StoryControlMode;
  cameraPreset: CameraPresetId;
  activeTag: NearbyInteractable | null;
  nearby: NearbyInteractable | null;
  worldTagRef: MutableRefObject<HTMLElement | null>;
  tagFaded: boolean;
  gesturePhase: 'hidden' | 'visible' | 'fading';
  hideBuiltInPrompt: boolean;
  isTouch: boolean;
  onTagPinChange: (pinned: boolean) => void;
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
              title={text.cameraPresets[id]}
              onClick={() => props.onPresetChange(id)}
            >
              {text.cameraPresets[id]}
            </button>
          ))}
        </fieldset>
      )}

      <span className="sr-only" aria-live="polite">
        {props.nearby
          ? `${text.interactActionPrefix} ${props.nearby.label}`
          : ''}
      </span>

      {!props.hideBuiltInPrompt && props.activeTag ? (
        <WorldTagButton
          target={props.activeTag}
          anchorRef={props.worldTagRef}
          faded={props.tagFaded}
          onPinChange={props.onTagPinChange}
          onInteract={props.onInteract}
        />
      ) : null}

      <GestureHintOverlay
        phase={props.gesturePhase}
        controlMode={props.controlMode}
        isTouch={props.isTouch}
      />
    </>
  );
}

export type StoryExperienceProps = {
  readonly stage: StoryStage;
  readonly businesses: readonly Business[];
  readonly contributions?: Contributions | null;
  readonly xFollowers?: XFollowers | null;
  readonly onStageRequest?: (stage: StoryStage) => void;
  readonly onInteract?: (target: StoryInteractTarget) => void;
  readonly focus?: StoryInteractTarget | null;
  readonly controlMode?: StoryControlMode;
  readonly quality?: StoryQualityPreference;
  readonly onNearbyChange?: (nearby: NearbyInteractable | null) => void;
  readonly hideBuiltInPrompt?: boolean;
  readonly timeOverrideHours?: number;
  readonly fallback: ReactNode;
  readonly onFallbackChange?: (isFallback: boolean) => void;
  readonly onControlModeChange?: (mode: StoryControlMode) => void;
  readonly onInstantCameraChange?: (instant: boolean) => void;
  readonly projectsScreenRef?: MutableRefObject<HTMLElement | null>;
  readonly projectsScreenSignal?: number;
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
    onControlModeChange,
    onInstantCameraChange,
    projectsScreenRef,
    projectsScreenSignal = 0,
  } = props;

  const [stageNode, setStageNode] = useState<HTMLElement | null>(null);
  const stageRef = useMemo(() => ({ current: stageNode }), [stageNode]);
  const { canRender, majorCaveat } = useSceneCapability();
  const active = useViewportActive(stageRef, false);
  const isTouch = useCoarsePointer();
  const reducedMotion = useReducedMotionFlag();

  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const handleSceneFailure = useCallback(() => {
    setSceneFailed(true);
    setSceneReady(false);
  }, []);

  const handleFirstFrame = useCallback(() => {
    setSceneReady(true);
  }, []);

  const sceneOn = canRender && !sceneFailed;
  const sceneLive = sceneOn && sceneReady;
  const fallbackSettled = useFallbackSettled(sceneLive);

  useEffect(() => {
    if (!sceneOn) {
      setSceneReady(false);
    }
  }, [sceneOn]);

  useEffect(() => {
    onFallbackChange?.(!sceneLive);
  }, [sceneLive, onFallbackChange]);

  const [deskSubPhase, setDeskSubPhase] = useState<DeskSubPhase>(() =>
    stage === 'desk' ? 'intro' : 'ready',
  );
  const [deskFocusTarget, setDeskFocusTarget] = useState<DeskFocusTarget>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [nearby, setNearby] = useState<NearbyInteractable | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<NearbyInteractable | null>(
    null,
  );
  const [tagPinned, setTagPinned] = useState(false);
  const worldTagRef = useRef<HTMLElement | null>(null);
  const [wakeSignal, setWakeSignal] = useState(0);
  const [runtimeTier, setRuntimeTier] = useState<PerformanceTier>('full');

  const activeTag = hoveredTarget ?? nearby;
  const tagFaded = useWorldTagFade(activeTag?.id ?? null, tagPinned);

  useEffect(() => {
    if (stage !== 'office') setHoveredTarget(null);
  }, [stage]);

  const gesturePhase = useFirstVisitGestureHint(
    sceneLive && stage === 'office',
    reducedMotion,
  );

  const lowEnd = useLowEndDevice();
  const effectiveControlMode = resolveEffectiveControlMode(
    controlMode,
    quality,
    majorCaveat,
    lowEnd,
  );

  useEffect(() => {
    onControlModeChange?.(effectiveControlMode);
  }, [effectiveControlMode, onControlModeChange]);

  useEffect(() => {
    onInstantCameraChange?.(majorCaveat || reducedMotion);
  }, [majorCaveat, reducedMotion, onInstantCameraChange]);

  const localHours = useLocalHours(timeOverrideHours);
  const timePhase = useMemo(() => classifyTimeOfDay(localHours), [localHours]);
  const telemetry = useMemo<Partial<StudioTelemetry> | undefined>(
    () =>
      contributions !== undefined || xFollowers !== undefined
        ? { contributions, xFollowers }
        : undefined,
    [contributions, xFollowers],
  );

  const wakeCanvas = useCallback(() => setWakeSignal((n) => n + 1), []);

  // stage 切回 desk 时不再重复播放开场动画；离开 desk 或非 ready 态时清理焦点高亮。
  useEffect(() => {
    if (stage !== 'desk') {
      setDeskSubPhase('ready');
      setDeskFocusTarget(null);
    }
    wakeCanvas();
  }, [stage, wakeCanvas]);

  useEffect(() => {
    if (deskSubPhase !== 'ready') setDeskFocusTarget(null);
  }, [deskSubPhase]);

  // 软件渲染钻屏使用 520ms 短过渡后发出进入办公室请求。
  useEffect(() => {
    if (!majorCaveat || stage !== 'desk' || deskSubPhase !== 'portal') return;
    const id = window.setTimeout(() => {
      onStageRequest?.('office');
    }, 520);
    return () => window.clearTimeout(id);
  }, [majorCaveat, stage, deskSubPhase, onStageRequest]);

  const { walkInputRef, pressedKeysRef, syncKeys, handleJoystickChange } =
    useWalkInputBridge(wakeCanvas);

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

  const handleHoverPoint = useCallback(
    (point: OfficeInteractablePoint | null) => {
      setHoveredTarget(toNearby(point));
    },
    [],
  );

  const handleEscape = useCallback(() => {
    onStageRequest?.('office');
  }, [onStageRequest]);

  useStoryKeyboard({
    enabled: sceneLive,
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

  return (
    <StoryExperienceLayers
      sceneOn={sceneOn}
      sceneReady={sceneReady}
      fallbackSettled={fallbackSettled}
      fallback={fallback}
    >
      <section
        ref={setStageNode}
        className={`story-stage story-stage--${stage}`}
        data-stage={stage}
        data-control-mode={effectiveControlMode}
        data-tier={runtimeTier}
        data-time-phase={timePhase}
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
                active={sceneLive ? active : true}
                majorCaveat={majorCaveat}
                quality={quality}
                stage={stage}
                deskSubPhase={deskSubPhase}
                deskFocusTarget={deskFocusTarget}
                businesses={businesses}
                localHours={localHours}
                telemetry={telemetry}
                controlMode={effectiveControlMode}
                cameraPreset={cameraPreset}
                focus={focus}
                isTouch={isTouch}
                reducedMotion={reducedMotion}
                wakeSignal={wakeSignal + projectsScreenSignal}
                walkInputRef={walkInputRef}
                worldTagAnchorRef={worldTagRef}
                projectsScreenRef={projectsScreenRef}
                onIntroComplete={handleSkipIntro}
                onEnterOffice={handleStartPortal}
                onPortalComplete={handlePortalComplete}
                onInteractTrigger={handleInteractTrigger}
                onNearbyChange={handleNearbyPoint}
                onHoverTargetChange={handleHoverPoint}
                onTierChange={setRuntimeTier}
                onFirstFrame={handleFirstFrame}
                onContextLost={handleSceneFailure}
              />
            </Suspense>
          </SceneErrorBoundary>
        </div>

        {stage === 'desk' ? (
          <DeskHudOverlay
            subPhase={deskSubPhase}
            lightweight={majorCaveat}
            onSkipIntro={handleSkipIntro}
            onStartPortal={handleStartPortal}
            onOpenLetter={() => handleInteractTrigger('letter')}
            onDeskFocusChange={setDeskFocusTarget}
          />
        ) : null}

        {stage === 'office' ? (
          <OfficeHudOverlay
            controlMode={effectiveControlMode}
            cameraPreset={cameraPreset}
            activeTag={activeTag}
            nearby={nearby}
            worldTagRef={worldTagRef}
            tagFaded={tagFaded}
            gesturePhase={gesturePhase}
            hideBuiltInPrompt={hideBuiltInPrompt}
            isTouch={isTouch}
            onTagPinChange={setTagPinned}
            onPresetChange={(p) => {
              setCameraPreset(p);
              setWakeSignal((n) => n + 1);
            }}
            onInteract={handleInteractTrigger}
            onJoystickChange={handleJoystickChange}
          />
        ) : null}
      </section>
    </StoryExperienceLayers>
  );
}
