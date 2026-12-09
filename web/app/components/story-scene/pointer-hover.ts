/**
 * 依赖输入：3D 可互动物体的当前悬停状态、可交互目标与交互开关。
 * 目标输出：指针移入、移出、交互禁用（如项目电脑屏幕激活）及卸载时的纯状态转移与副作用指令。
 * 任务边界：不依赖 Three.js 或 DOM，仅计算状态转移与是否需要写入 cursor/通知悬停目标，避免跨物体误清空光标。
 */
import type { StoryInteractTarget } from '#/lib/story-discoverables.ts';

export type PointerHoverState = {
  readonly hovered: boolean;
  readonly target: StoryInteractTarget | null;
};

export type PointerHoverEffect = {
  readonly state: PointerHoverState;
  readonly hoveredChanged: boolean;
  /** 'pointer' 或 '' 表示写入 document.body.style.cursor；null 表示不修改光标。 */
  readonly cursor: 'pointer' | '' | null;
  /** undefined 表示不通知；否则将该值传给 onHoverTarget。 */
  readonly hoverTargetNotification: StoryInteractTarget | null | undefined;
};

export const INITIAL_POINTER_HOVER_STATE: PointerHoverState = {
  hovered: false,
  target: null,
};

/** 指针移入可互动物体时进入悬停态并设置手型光标。 */
export function enterPointerHover(
  state: PointerHoverState,
  target: StoryInteractTarget | null,
): PointerHoverEffect {
  if (!target) {
    return {
      state,
      hoveredChanged: false,
      cursor: null,
      hoverTargetNotification: undefined,
    };
  }
  return {
    state: { hovered: true, target },
    hoveredChanged: !state.hovered,
    cursor: 'pointer',
    hoverTargetNotification: target,
  };
}

/** 指针移出、目标失效或组件卸载时清理当前物体的悬停态；未悬停时不触发副作用。 */
export function clearPointerHover(
  state: PointerHoverState,
): PointerHoverEffect {
  if (!state.hovered) {
    return {
      state: state.target === null ? state : INITIAL_POINTER_HOVER_STATE,
      hoveredChanged: false,
      cursor: null,
      hoverTargetNotification: undefined,
    };
  }
  return {
    state: INITIAL_POINTER_HOVER_STATE,
    hoveredChanged: true,
    cursor: '',
    hoverTargetNotification: null,
  };
}

/**
 * 同步物体的交互可用性与当前目标：
 * - 变为不可交互或 target 置空（如项目电脑进入 projects 激活态）时，若当前正处于悬停则清理状态与光标；
 * - target 切换到另一目标时同样清理旧目标的悬停残留；
 * - 仍为同一可交互目标时保持现状。
 */
export function reconcilePointerHover(
  state: PointerHoverState,
  interactive: boolean,
  target: StoryInteractTarget | null,
): PointerHoverEffect {
  if (!interactive || !target) {
    return clearPointerHover(state);
  }
  if (state.hovered && state.target !== target) {
    return clearPointerHover(state);
  }
  return {
    state,
    hoveredChanged: false,
    cursor: null,
    hoverTargetNotification: undefined,
  };
}
