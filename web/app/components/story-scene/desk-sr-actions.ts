/**
 * 依赖输入：进入办公室回调、阅读委托信回调与可选的键盘焦点目标变化回调。
 * 目标输出：工位就绪态（stage=desk, subPhase=ready）下供键盘与读屏访问的两个视觉隐藏按钮，
 *   聚焦时通过 CSS 浮现为轻量焦点提示并在 3D 场景同步高亮对应物体。
 * 任务边界：纯 DOM 无障碍控件（纯 createElement，支持 node --test 直接单测），不依赖 Three.js。
 */
import { createElement, type ReactElement } from 'react';
import type { Locale } from '#/lib/locale.ts';
import { storySceneCopy } from './copy.ts';

export type DeskFocusTarget = 'screen' | 'letter' | null;

export function DeskSrActions(props: {
  readonly locale?: Locale;
  readonly onStartPortal: () => void;
  readonly onOpenLetter: () => void;
  readonly onFocusChange?: (target: DeskFocusTarget) => void;
}): ReactElement {
  const text = storySceneCopy(props.locale ?? 'zh');
  return createElement(
    'div',
    { className: 'story-desk-sr-actions' },
    createElement(
      'button',
      {
        type: 'button',
        className: 'story-sr-action',
        'data-desk-action': 'enter',
        'aria-label': text.deskEnterAction,
        onClick: props.onStartPortal,
        onFocus: () => props.onFocusChange?.('screen'),
        onBlur: () => props.onFocusChange?.(null),
      },
      text.deskEnterAction,
    ),
    createElement(
      'button',
      {
        type: 'button',
        className: 'story-sr-action',
        'data-desk-action': 'letter',
        'aria-label': text.deskLetterAction,
        onClick: props.onOpenLetter,
        onFocus: () => props.onFocusChange?.('letter'),
        onBlur: () => props.onFocusChange?.(null),
      },
      text.deskLetterAction,
    ),
  );
}
