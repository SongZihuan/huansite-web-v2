/**
 * 依赖输入：面板变体（对话/项目/文章）、标题 id、关闭回调、自动聚焦标记、隐藏标记（hidden）与内容子节点。
 * 目标输出：场景旁的非模态面板壳，隐藏态自动挂 inert 与 aria-hidden="true" 以屏蔽焦点与读屏，恢复可见时立即撤销；
 *   同时导出按渲染阶段判定常规面板隐藏态与面板层类名的纯函数。
 * 任务边界：纯界面（纯 createElement，支持 node --test 直接单测），不持有路由或 3D 状态。
 */
import {
  createElement,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import type { Locale } from '#/lib/locale.ts';
import { storyHudCopy } from './copy.ts';

export type StoryPanelLayerPhase = 'loading' | 'live' | 'fallback';

/**
 * 判断常规面板（对话、文章）当前是否处于加载遮罩之下：
 * 仅在 loading 阶段施加 inert 与 aria-hidden，进入 live 或 fallback 立即恢复可见与可聚焦。
 */
export function isStoryPanelHidden(phase: StoryPanelLayerPhase): boolean {
  return phase === 'loading';
}

/** 根据三层阶段算出面板外层类名，使所有面板的淡入透明度与 3D 舞台层 / 静态降级层同步。 */
export function resolveStoryPanelLayerClass(
  phase: StoryPanelLayerPhase,
): string {
  return phase === 'loading'
    ? 'story-panel-layer story-panel-layer--loading'
    : 'story-panel-layer story-panel-layer--ready';
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
    return;
  }
  (ref as { current: T | null }).current = value;
}

export type StoryPanelProps = {
  readonly labelledBy: string;
  readonly variant: 'chat' | 'projects' | 'writing';
  readonly onClose: () => void;
  readonly autoFocus?: boolean;
  /** 面板视觉不可见或尚未就绪时为 true：施加 inert 与 aria-hidden="true"，阻止聚焦与读屏。 */
  readonly hidden?: boolean;
  readonly className?: string;
  readonly panelRef?: Ref<HTMLElement>;
  readonly bodyRef?: Ref<HTMLDivElement>;
  readonly children?: ReactNode;
  readonly locale?: Locale;
};

/**
 * 场景旁的非模态面板（对话、项目、文章）。标题由内容自己渲染，用 labelledBy 关联。
 * 仅在用户主动打开面板（autoFocus 为 true）且面板可见（hidden 为 false）时将焦点移进面板，
 * 避免页面直接加载或面板隐藏时抢占焦点；Esc 或关闭按钮调用 onClose。键盘事件不冒泡到 window。
 */
export function StoryPanel(props: StoryPanelProps): ReactElement {
  const ref = useRef<HTMLElement | null>(null);
  const { panelRef, hidden = false } = props;

  const setSectionRef = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node;
      assignRef(panelRef, node);
    },
    [panelRef],
  );

  useEffect(() => {
    if (props.autoFocus && !hidden) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [props.autoFocus, hidden]);

  const panelClass = props.className
    ? `story-panel story-panel--${props.variant} ${props.className}`
    : `story-panel story-panel--${props.variant}`;

  return createElement(
    'section',
    {
      ref: setSectionRef,
      className: panelClass,
      'aria-labelledby': props.labelledBy,
      'aria-hidden': hidden ? true : undefined,
      inert: hidden,
      tabIndex: -1,
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (hidden) return;
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          props.onClose();
        }
      },
    },
    createElement(
      'button',
      {
        type: 'button',
        className: 'story-close story-panel-close',
        'aria-label': storyHudCopy(props.locale ?? 'zh').close,
        onClick: props.onClose,
      },
      createElement('span', { 'aria-hidden': true }, '×'),
    ),
    createElement(
      'div',
      { ref: props.bodyRef, className: 'story-panel-body' },
      props.children,
    ),
  );
}
