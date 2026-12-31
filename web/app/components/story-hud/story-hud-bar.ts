/**
 * 依赖输入：当前路径、镜头模式（第三人称跟随 / 俯视全景）与切换回调，以及彩蛋轻提示文本。
 * 目标输出：右上角悬浮圆形图标组（第三人称/俯视全景两态切换按钮与导航菜单按钮）和读屏可播报的彩蛋轻提示。
 * 任务边界：纯界面（纯 createElement，支持 node --test 直接单测），不显示已发现计数徽章，不持有路由或存储。
 */
import { createElement, type ReactElement } from 'react';
import { localeFromPathname } from '#/lib/locale.ts';
import { storyHudCopy } from './copy.ts';
import { StoryCornerMenu } from './story-corner-menu.ts';
import { FollowCameraIcon, OverviewCameraIcon } from './story-icons.ts';

export type StoryHudProps = {
  readonly currentPath: string;
  /** true 表示当前处于俯视全景模式，false 表示处于第三人称跟随模式。 */
  readonly overviewCamera: boolean;
  readonly showModeToggle: boolean;
  readonly onToggleMode: () => void;
};

/**
 * 右上角悬浮的圆形小图标组：第三人称跟随 / 俯视全景切换按钮与导航菜单按钮。
 * 聊天与项目面板打开时自动隐藏镜头切换，仅保留菜单入口。
 */
export function StoryHud(props: StoryHudProps): ReactElement {
  const text = storyHudCopy(localeFromPathname(props.currentPath));
  const toggleLabel = props.overviewCamera
    ? text.switchToFollow
    : text.switchToOverview;

  return createElement(
    'div',
    { className: 'story-hud' },
    props.showModeToggle
      ? createElement(
          'button',
          {
            type: 'button',
            className: 'story-corner-btn story-mode-toggle',
            'aria-pressed': props.overviewCamera,
            'aria-label': toggleLabel,
            title: toggleLabel,
            onClick: props.onToggleMode,
          },
          props.overviewCamera ? FollowCameraIcon() : OverviewCameraIcon(),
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
