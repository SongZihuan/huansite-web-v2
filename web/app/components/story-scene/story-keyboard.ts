/**
 * 依赖输入：window keydown 事件与 3D 体验的当前阶段、聚焦状态、操控模式及回调。
 * 目标输出：统一的键盘事件分发纯函数（工位跳过/钻屏、大厅移动与交互、面板 Esc 退出）与方向键行走向量计算。
 * 任务边界：不绑定 DOM 监听器，不直接调用路由；已由面板或菜单 preventDefault 的事件直接跳过，避免双触发。
 */
import type {
  NearbyInteractable,
  StoryControlMode,
  StoryInteractTarget,
  StoryStage,
  WalkInput,
} from '#/lib/story-discoverables.ts';

export type DeskKeyboardPhase = 'intro' | 'ready' | 'portal';

export const WALK_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export type StoryKeyEventLike = {
  readonly key: string;
  readonly code: string;
  readonly defaultPrevented: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly target: EventTarget | null;
  preventDefault(): void;
};

export type KeyboardBridgeParams = {
  readonly enabled: boolean;
  readonly stage: StoryStage;
  readonly deskSubPhase: DeskKeyboardPhase;
  readonly controlMode: StoryControlMode;
  readonly focus: StoryInteractTarget | null;
  readonly nearby: NearbyInteractable | null;
  readonly pressedKeysRef: { current: Set<string> };
  readonly onSyncKeys: () => void;
  readonly onSkipIntro: () => void;
  readonly onStartPortal: () => void;
  readonly onInteractTrigger: (target: StoryInteractTarget) => void;
  readonly onEscape: () => void;
};

export function computeKeyWalkInput(keys: ReadonlySet<string>): WalkInput {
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

function handleDeskKeyDown(
  event: StoryKeyEventLike,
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
  event: StoryKeyEventLike,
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

export function dispatchStoryKeyDown(
  event: StoryKeyEventLike,
  p: KeyboardBridgeParams,
): void {
  // 面板或角落菜单已消费该按键（调用了 preventDefault）时不再重复触发。
  if (event.defaultPrevented) return;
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
