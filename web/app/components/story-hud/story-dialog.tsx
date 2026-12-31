import { type ReactNode, useEffect, useRef } from 'react';
import type { Locale } from '#/lib/locale.ts';
import { storyHudCopy } from './copy.ts';

/**
 * 模态浮层：原生 dialog，打开时焦点留在框内，Esc、关闭按钮或点遮罩关闭。
 * 键盘事件不再冒泡到 window，避免在框内按键时驱动 3D 场景。
 */
export function StoryDialog(props: {
  id: string;
  title: string;
  kicker?: string;
  tone?: 'paper' | 'panel';
  locale?: Locale;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = storyHudCopy(props.locale ?? 'zh');
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `${props.id}-title`;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`story-dialog story-dialog--${props.tone ?? 'panel'}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <div className="story-dialog-body">
        <div className="story-dialog-head">
          <div>
            {props.kicker ? (
              <p className="story-dialog-kicker">{props.kicker}</p>
            ) : null}
            <h2 id={titleId} className="story-dialog-title">
              {props.title}
            </h2>
          </div>
          <button
            type="button"
            className="story-close"
            aria-label={text.close}
            onClick={props.onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  );
}
