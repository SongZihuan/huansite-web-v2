/**
 * 依赖输入：调用方传入的 GitHub 贡献日历与 X 粉丝数（可为 null），以及浏览器 WebGL 与减少动态偏好。
 * 目标输出：首页三幕沉浸体验壳层（开场标题、深夜工位进入按钮、钻屏光效、代码世界 HUD、地标链接），
 * 工位副屏数据的读屏摘要，以及带同款遥测面板的静态降级封面。
 * 任务边界：通过 React.lazy 延迟加载 Three.js Canvas，保证预渲染 HTML 包含唯一 h1 与三个直达链接。
 */
import {
  lazy,
  type MutableRefObject,
  type RefObject,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useNavigate } from 'react-router';
import {
  SceneErrorBoundary,
  useSceneCapability,
  useViewportActive,
} from '#/components/scene-host/index.ts';
import type { StudioTelemetry } from '#/components/studio-scene/index.ts';
import type { Contributions } from '#/lib/github-data.ts';
import type { XFollowers } from '#/lib/social.ts';
import {
  type DriveInput,
  type LandmarkSpec,
  SPAWN_X,
  SPAWN_Z,
  WORLD_LANDMARKS,
  WORLD_RADIUS,
  type WorldPhase,
} from '#/lib/world-physics.ts';
import type { CraftTelemetry } from './code-world.tsx';
import { TelemetryPanel, TelemetrySummary } from './studio-telemetry.tsx';
import { text } from './text.ts';
import { VirtualJoystick } from './virtual-joystick.tsx';

const LazyWorldCanvas = lazy(() => import('./world-canvas.tsx'));

const DIRECT_LINKS = [
  { id: 'projects' as const, to: '/projects' as const },
  { id: 'writing' as const, to: '/writing/anchor' as const },
  { id: 'chat' as const, to: '/chat' as const },
] as const;

const DRIVE_KEY_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]);

function computeKeyDriveInput(keys: ReadonlySet<string>): DriveInput {
  const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
  const back = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
  const fwd = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  return { moveX: right - left, moveZ: back - fwd, boost };
}

function isInteractiveElement(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return el?.tagName === 'A' || el?.tagName === 'BUTTON';
}

function isActivationKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.code === 'Space';
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey;
}

/** 键盘与触屏各一句提示，按 (pointer: coarse) 只显示其一，预渲染时两句都在 HTML 里。 */
function InputHint(props: { className: string; keys: string; touch: string }) {
  return (
    <span className={props.className}>
      <span className="input-hint--keys">{props.keys}</span>
      <span className="input-hint--touch">{props.touch}</span>
    </span>
  );
}

function StaticWorldCover(props: { telemetry: StudioTelemetry }) {
  return (
    <section className="world-fallback" aria-labelledby="world-title">
      <div className="world-fallback-grid" aria-hidden="true" />
      <div className="world-fallback-inner">
        <p className="world-kicker">{text.introKicker}</p>
        <h1 id="world-title" className="world-fallback-title">
          {text.title}
        </h1>
        <section
          className="world-fallback-links"
          aria-label={text.skipRegionLabel}
        >
          {DIRECT_LINKS.map((item) => {
            const copy = text.landmarks[item.id];
            return (
              <Link
                key={item.id}
                to={item.to}
                className={`world-entry-card world-entry-card--${item.id}`}
              >
                <span className="world-entry-code">{copy.codeTag}</span>
                <strong className="world-entry-title">{copy.title}</strong>
                <span className="world-entry-summary">{copy.summary}</span>
              </Link>
            );
          })}
        </section>
        <TelemetryPanel data={props.telemetry} />
      </div>
    </section>
  );
}

function applyRadarDot(dot: HTMLDivElement, telemetry: CraftTelemetry): void {
  const px = 50 + (telemetry.x / WORLD_RADIUS) * 42;
  const py = 50 + (telemetry.z / WORLD_RADIUS) * 42;
  const deg = (-telemetry.heading * 180) / Math.PI;
  dot.style.left = `${px.toFixed(1)}%`;
  dot.style.top = `${py.toFixed(1)}%`;
  dot.style.transform = `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg)`;
}

function nextRadarIdleFrames(
  lightweight: boolean,
  speed: number,
  current: number,
): number {
  if (!lightweight) return 1;
  return speed > 0.05 ? 12 : current - 1;
}

function WorldRadar(props: {
  telemetryRef: MutableRefObject<CraftTelemetry>;
  lightweight: boolean;
  wakeSignal: number;
}) {
  const playerDotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (props.wakeSignal < 0) return;
    let raf = 0;
    let remaining = props.lightweight ? 18 : 1;
    const sync = () => {
      const dot = playerDotRef.current;
      const telemetry = props.telemetryRef.current;
      if (dot) applyRadarDot(dot, telemetry);
      remaining = nextRadarIdleFrames(
        props.lightweight,
        telemetry.speed,
        remaining,
      );
      if (remaining > 0) raf = window.requestAnimationFrame(sync);
    };
    raf = window.requestAnimationFrame(sync);
    return () => window.cancelAnimationFrame(raf);
  }, [props.telemetryRef, props.lightweight, props.wakeSignal]);

  return (
    <div className="world-radar" aria-label={text.radarLabel} role="img">
      <div className="world-radar-ring" aria-hidden="true" />
      {WORLD_LANDMARKS.map((lm) => {
        const lx = 50 + (lm.x / WORLD_RADIUS) * 42;
        const ly = 50 + (lm.z / WORLD_RADIUS) * 42;
        return (
          <span
            key={lm.id}
            className={`world-radar-landmark world-radar-landmark--${lm.id}`}
            style={{ left: `${lx}%`, top: `${ly}%` }}
            aria-hidden="true"
          />
        );
      })}
      <div
        ref={playerDotRef}
        className="world-radar-player"
        aria-hidden="true"
      />
    </div>
  );
}

function LandmarkPrompt(props: { landmark: LandmarkSpec }) {
  const copy = text.landmarks[props.landmark.id];
  return (
    <section
      className={`world-landmark-prompt world-landmark-prompt--${props.landmark.id}`}
      aria-live="polite"
      aria-label={copy.title}
    >
      <div className="world-landmark-copy">
        <span className="world-landmark-code">{copy.codeTag}</span>
        <strong>{copy.title}</strong>
        <p>{copy.summary}</p>
      </div>
      <div className="world-landmark-cta">
        <Link to={props.landmark.to} className="world-btn world-btn--primary">
          {copy.action}
        </Link>
        <InputHint
          className="world-landmark-hint"
          keys={copy.hint}
          touch={copy.hintTouch}
        />
      </div>
    </section>
  );
}

function PhaseOverlay(props: {
  phase: WorldPhase;
  lightweight: boolean;
  wakeSignal: number;
  nearbyLandmark: LandmarkSpec | null;
  telemetryRef: MutableRefObject<CraftTelemetry>;
  studioTakesFocus: boolean;
  onEnterPortal: () => void;
  onReturnToStudio: () => void;
  onJoystickChange: (moveX: number, moveZ: number, boost: boolean) => void;
}) {
  if (props.phase === 'portal') {
    return (
      <div
        className={
          props.lightweight
            ? 'world-portal-veil world-portal-veil--lite'
            : 'world-portal-veil'
        }
        aria-live="polite"
      >
        <div className="world-portal-ring" aria-hidden="true" />
        <p className="world-portal-label">{text.portalStatus}</p>
      </div>
    );
  }

  if (props.phase === 'studio') {
    return (
      <StudioPanel
        takeFocus={props.studioTakesFocus}
        onEnterPortal={props.onEnterPortal}
      />
    );
  }

  if (props.phase !== 'world') return null;

  return (
    <WorldHud
      lightweight={props.lightweight}
      wakeSignal={props.wakeSignal}
      nearbyLandmark={props.nearbyLandmark}
      telemetryRef={props.telemetryRef}
      onReturnToStudio={props.onReturnToStudio}
      onJoystickChange={props.onJoystickChange}
    />
  );
}

function StudioPanel(props: { takeFocus: boolean; onEnterPortal: () => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { takeFocus } = props;

  // 焦点原本在「跳过开场」或「回到工位」上，按钮卸载后把焦点交给「进入世界」。
  useEffect(() => {
    if (takeFocus) buttonRef.current?.focus({ preventScroll: true });
  }, [takeFocus]);

  return (
    <div className="world-studio-panel">
      <div className="world-studio-meta">
        <span className="world-status-dot" aria-hidden="true" />
        <span>{text.studioStatus}</span>
      </div>
      <p className="world-studio-hint">
        <InputHint
          className="world-hint-text"
          keys={text.studioHint}
          touch={text.studioHintTouch}
        />
      </p>
      <button
        ref={buttonRef}
        type="button"
        className="world-btn world-btn--primary"
        onClick={props.onEnterPortal}
      >
        {text.studioAction}
      </button>
    </div>
  );
}

function WorldHud(props: {
  lightweight: boolean;
  wakeSignal: number;
  nearbyLandmark: LandmarkSpec | null;
  telemetryRef: MutableRefObject<CraftTelemetry>;
  onReturnToStudio: () => void;
  onJoystickChange: (moveX: number, moveZ: number, boost: boolean) => void;
}) {
  return (
    <>
      <div className="world-hud-top-right">
        <WorldRadar
          telemetryRef={props.telemetryRef}
          lightweight={props.lightweight}
          wakeSignal={props.wakeSignal}
        />
        <button
          type="button"
          className="world-btn world-btn--subtle"
          onClick={props.onReturnToStudio}
        >
          {text.backToStudio}
        </button>
      </div>
      <VirtualJoystick onChange={props.onJoystickChange} />
      <div className="world-controls-hint" aria-hidden="true">
        <span className="world-controls-desktop">
          {text.worldControlsDesktop}
        </span>
        <span className="world-controls-touch">{text.worldControlsTouch}</span>
      </div>
      {props.nearbyLandmark ? (
        <LandmarkPrompt landmark={props.nearbyLandmark} />
      ) : null}
    </>
  );
}

type KeyHandlers = {
  phase: WorldPhase;
  nearbyLandmark: LandmarkSpec | null;
  pressedKeysRef: MutableRefObject<Set<string>>;
  onSyncKeys: () => void;
  onSkipIntro: () => void;
  onEnterPortal: () => void;
  onNavigate: (to: string) => void;
};

function dispatchWorldKey(event: KeyboardEvent, h: KeyHandlers): void {
  if (event.key === 'Enter' && h.nearbyLandmark) {
    event.preventDefault();
    h.onNavigate(h.nearbyLandmark.to);
    return;
  }
  if (!DRIVE_KEY_CODES.has(event.code)) return;
  if (event.code.startsWith('Arrow')) event.preventDefault();
  h.pressedKeysRef.current.add(event.code);
  h.onSyncKeys();
}

function dispatchKeyDown(event: KeyboardEvent, h: KeyHandlers): void {
  // 留给浏览器快捷键（刷新、关闭标签页、前进后退）。
  if (hasModifier(event)) return;
  // 焦点在按钮或链接上时，Enter 和空格交给元素本身。
  if (isInteractiveElement(event.target) && isActivationKey(event)) return;
  if (h.phase === 'intro' && event.key !== 'Tab' && event.key !== 'Shift') {
    event.preventDefault();
    h.onSkipIntro();
    return;
  }
  if (h.phase === 'studio' && isActivationKey(event)) {
    event.preventDefault();
    h.onEnterPortal();
    return;
  }
  if (h.phase === 'world') dispatchWorldKey(event, h);
}

function useWorldKeyboard(params: KeyHandlers & { enabled: boolean }) {
  const {
    enabled,
    phase,
    nearbyLandmark,
    pressedKeysRef,
    onSyncKeys,
    onSkipIntro,
    onEnterPortal,
    onNavigate,
  } = params;

  useEffect(() => {
    if (!enabled) return;

    const handlers: KeyHandlers = {
      phase,
      nearbyLandmark,
      pressedKeysRef,
      onSyncKeys,
      onSkipIntro,
      onEnterPortal,
      onNavigate,
    };
    const onKeyDown = (event: KeyboardEvent) =>
      dispatchKeyDown(event, handlers);
    const onKeyUp = (event: KeyboardEvent) => {
      if (pressedKeysRef.current.delete(event.code)) onSyncKeys();
    };
    const onBlur = () => {
      pressedKeysRef.current.clear();
      onSyncKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    enabled,
    phase,
    nearbyLandmark,
    pressedKeysRef,
    onSyncKeys,
    onSkipIntro,
    onEnterPortal,
    onNavigate,
  ]);
}

function TitleAnchor(props: {
  phase: WorldPhase;
  lightweight: boolean;
  skipButtonRef: RefObject<HTMLButtonElement | null>;
  onSkipIntro: () => void;
}) {
  const isIntro = props.phase === 'intro';
  return (
    <div
      className={
        isIntro
          ? 'world-title-anchor world-title-anchor--intro'
          : 'world-title-anchor world-title-anchor--docked'
      }
    >
      <p className="world-kicker">{text.introKicker}</p>
      <h1 id="world-title" className="world-headline">
        {text.title}
      </h1>
      {isIntro ? (
        <div className="world-intro-actions">
          <button
            type="button"
            ref={props.skipButtonRef}
            className="world-btn world-btn--ghost"
            onClick={props.onSkipIntro}
          >
            {props.lightweight ? text.introEnterLite : text.introSkip}
          </button>
          <InputHint
            className="world-hint-inline"
            keys={props.lightweight ? text.introHintLite : text.introHint}
            touch={
              props.lightweight ? text.introHintLiteTouch : text.introHintTouch
            }
          />
        </div>
      ) : null}
    </div>
  );
}

export type WorldExperienceProps = {
  readonly contributions: Contributions | null;
  readonly xFollowers: XFollowers | null;
};

export function WorldExperience(props: WorldExperienceProps) {
  const { contributions, xFollowers } = props;
  const studioTelemetry = useMemo<StudioTelemetry>(
    () => ({ contributions, xFollowers }),
    [contributions, xFollowers],
  );
  // 舞台在水合后才挂载（预渲染时是封面），用 state 记节点，
  // 让视口观察在舞台出现后再挂上；固定的 ref 对象不会触发重新观察。
  const [stageNode, setStageNode] = useState<HTMLElement | null>(null);
  const stageRef = useMemo(() => ({ current: stageNode }), [stageNode]);
  const { canRender, majorCaveat } = useSceneCapability();
  const active = useViewportActive(stageRef, false);
  const navigate = useNavigate();

  const [phase, setPhase] = useState<WorldPhase>('intro');
  const [nearbyLandmark, setNearbyLandmark] = useState<LandmarkSpec | null>(
    null,
  );
  const [wakeSignal, setWakeSignal] = useState(0);
  // 3D 出错或 WebGL 上下文丢失后换成静态封面，不再尝试重建。
  const [sceneFailed, setSceneFailed] = useState(false);
  const handleSceneFailure = useCallback(() => setSceneFailed(true), []);

  const inputRef = useRef<DriveInput>({ moveX: 0, moveZ: 0, boost: false });
  const keyInputRef = useRef<DriveInput>({ moveX: 0, moveZ: 0, boost: false });
  const touchInputRef = useRef<DriveInput>({
    moveX: 0,
    moveZ: 0,
    boost: false,
  });
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const telemetryRef = useRef<CraftTelemetry>({
    x: SPAWN_X,
    z: SPAWN_Z,
    heading: 0,
    speed: 0,
  });
  const portalProgressRef = useRef(0);

  const syncCombinedInput = useCallback(() => {
    const t = touchInputRef.current;
    inputRef.current =
      Math.hypot(t.moveX, t.moveZ) > 0.05 ? t : keyInputRef.current;
    setWakeSignal((n) => n + 1);
  }, []);

  const syncKeys = useCallback(() => {
    keyInputRef.current = computeKeyDriveInput(pressedKeysRef.current);
    syncCombinedInput();
  }, [syncCombinedInput]);

  const skipButtonRef = useRef<HTMLButtonElement>(null);
  const [studioTakesFocus, setStudioTakesFocus] = useState(false);

  const handleSkipIntro = useCallback(() => {
    const skip = skipButtonRef.current;
    if (skip && document.activeElement === skip) setStudioTakesFocus(true);
    setPhase((prev) => (prev === 'intro' ? 'studio' : prev));
  }, []);

  const handlePortalComplete = useCallback(() => setPhase('world'), []);

  // 软件渲染（无 GPU）时开场保留轻量静态标题 + 单帧低分辨率工作室渲染；
  // 钻屏改用短促 CSS 叠化（650ms）过渡到按需渲染的代码世界，不阻塞主线程。
  useEffect(() => {
    if (!majorCaveat || phase !== 'portal') return;
    const timer = window.setTimeout(handlePortalComplete, 650);
    return () => window.clearTimeout(timer);
  }, [majorCaveat, phase, handlePortalComplete]);

  const handleEnterPortal = useCallback(() => {
    setPhase((prev) => (prev === 'studio' ? 'portal' : prev));
  }, []);

  const handleReturnToStudio = useCallback(() => {
    pressedKeysRef.current.clear();
    keyInputRef.current = { moveX: 0, moveZ: 0, boost: false };
    touchInputRef.current = { moveX: 0, moveZ: 0, boost: false };
    inputRef.current = { moveX: 0, moveZ: 0, boost: false };
    setNearbyLandmark(null);
    setStudioTakesFocus(true);
    setPhase('studio');
  }, []);

  const handleJoystickChange = useCallback(
    (moveX: number, moveZ: number, boost: boolean) => {
      touchInputRef.current = { moveX, moveZ, boost };
      syncCombinedInput();
    },
    [syncCombinedInput],
  );

  const handleNavigate = useCallback(
    (to: string) => {
      void navigate(to);
    },
    [navigate],
  );

  const sceneOn = canRender && !sceneFailed;

  useWorldKeyboard({
    enabled: sceneOn,
    phase,
    nearbyLandmark,
    pressedKeysRef,
    onSyncKeys: syncKeys,
    onSkipIntro: handleSkipIntro,
    onEnterPortal: handleEnterPortal,
    onNavigate: handleNavigate,
  });

  if (!sceneOn) return <StaticWorldCover telemetry={studioTelemetry} />;

  return (
    <section
      ref={setStageNode}
      className={
        majorCaveat
          ? `world-stage world-stage--${phase} world-stage--lite`
          : `world-stage world-stage--${phase}`
      }
      aria-labelledby="world-title"
    >
      <div
        className="world-canvas-layer"
        role="img"
        aria-label={text.sceneLabel}
        onPointerDown={phase === 'intro' ? handleSkipIntro : undefined}
      >
        <SceneErrorBoundary fallback={null} onError={handleSceneFailure}>
          <Suspense fallback={null}>
            <LazyWorldCanvas
              active={active}
              majorCaveat={majorCaveat}
              phase={phase}
              wakeSignal={wakeSignal}
              telemetry={studioTelemetry}
              inputRef={inputRef}
              telemetryRef={telemetryRef}
              portalProgressRef={portalProgressRef}
              nearbyId={nearbyLandmark?.id ?? null}
              onIntroComplete={handleSkipIntro}
              onEnterPortal={handleEnterPortal}
              onPortalComplete={handlePortalComplete}
              onNearbyChange={setNearbyLandmark}
              onContextLost={handleSceneFailure}
            />
          </Suspense>
        </SceneErrorBoundary>
      </div>

      <TelemetrySummary data={studioTelemetry} />

      <div className="world-vignette" aria-hidden="true" />

      <TitleAnchor
        phase={phase}
        lightweight={majorCaveat}
        skipButtonRef={skipButtonRef}
        onSkipIntro={handleSkipIntro}
      />

      <PhaseOverlay
        phase={phase}
        lightweight={majorCaveat}
        wakeSignal={wakeSignal}
        nearbyLandmark={nearbyLandmark}
        telemetryRef={telemetryRef}
        studioTakesFocus={studioTakesFocus}
        onEnterPortal={handleEnterPortal}
        onReturnToStudio={handleReturnToStudio}
        onJoystickChange={handleJoystickChange}
      />

      <section className="world-quick-links" aria-label={text.skipRegionLabel}>
        <span className="world-quick-label">{text.skipHeading}</span>
        <ul>
          {DIRECT_LINKS.map((item) => (
            <li key={item.id}>
              <Link to={item.to}>{text.landmarks[item.id].title}</Link>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
