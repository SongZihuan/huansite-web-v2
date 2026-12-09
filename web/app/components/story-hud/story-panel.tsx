import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { text } from './text.ts';

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
    return;
  }
  (ref as { current: T | null }).current = value;
}

/**
 * 场景旁的非模态面板（对话、项目、文章）。标题由内容自己渲染，用 labelledBy 关联。
 * 仅在用户主动打开面板（autoFocus 为 true）时将焦点移进面板，避免页面直接加载时抢占焦点；
 * Esc 或关闭按钮调用 onClose。键盘事件不冒泡到 window。
 */
export function StoryPanel(props: {
  labelledBy: string;
  variant: 'chat' | 'projects' | 'writing';
  onClose: () => void;
  autoFocus?: boolean;
  className?: string;
  panelRef?: Ref<HTMLElement>;
  bodyRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const { panelRef } = props;

  const setSectionRef = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node;
      assignRef(panelRef, node);
    },
    [panelRef],
  );

  useEffect(() => {
    if (props.autoFocus) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [props.autoFocus]);

  const panelClass = props.className
    ? `story-panel story-panel--${props.variant} ${props.className}`
    : `story-panel story-panel--${props.variant}`;

  return (
    <section
      ref={setSectionRef}
      className={panelClass}
      aria-labelledby={props.labelledBy}
      tabIndex={-1}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          props.onClose();
        }
      }}
    >
      <button
        type="button"
        className="story-close story-panel-close"
        aria-label={text.close}
        onClick={props.onClose}
      >
        <span aria-hidden="true">×</span>
      </button>
      <div ref={props.bodyRef} className="story-panel-body">
        {props.children}
      </div>
    </section>
  );
}
