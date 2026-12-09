/**
 * 依赖输入：当前路径、镜头切换状态与回调，以及彩蛋轻提示文本。
 * 目标输出：右上角悬浮圆形图标组（镜头切换按钮与导航菜单按钮）和读屏可播报的彩蛋轻提示。
 * 任务边界：纯界面（纯 createElement，支持 node --test 直接单测），不显示已发现计数徽章，不持有路由或存储。
 */
import { createElement, type ReactElement } from 'react';
import { StoryCornerMenu } from './story-corner-menu.ts';
import { CameraLockIcon } from './story-icons.ts';
import { text } from './text.ts';

export type StoryHudProps = {
  readonly currentPath: string;
  readonly fixedCamera: boolean;
  readonly showModeToggle: boolean;
  readonly onToggleMode: () => void;
};

/**
 * 右上角悬浮的圆形小图标组：镜头切换图标按钮与导航菜单按钮。
 * 聊天与项目面板打开时自动隐藏镜头切换，仅保留菜单入口。
 */
export function StoryHud(props: StoryHudProps): ReactElement {
  return createElement(
    'div',
    { className: 'story-hud' },
    props.showModeToggle
      ? createElement(
          'button',
          {
            type: 'button',
            className: 'story-corner-btn story-mode-toggle',
            'aria-pressed': props.fixedCamera,
            'aria-label': text.fixedCamera,
            title: text.fixedCamera,
            onClick: props.onToggleMode,
          },
          CameraLockIcon(),
        )
      : null,
    createElement(StoryCornerMenu, { currentPath: props.currentPath }),
  );
}

/** 彩蛋轻提示。容器常驻，内容变化时由读屏播报。 */
export function StoryToast(props: {
  readonly message: string | null;
}): ReactElement {
  return createElement(
    'p',
    { className: 'story-toast', role: 'status' },
    props.message
      ? createElement('span', { className: 'story-toast-inner' }, props.message)
      : null,
  );
}
