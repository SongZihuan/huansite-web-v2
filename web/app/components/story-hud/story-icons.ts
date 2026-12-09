/**
 * 依赖输入：可选图标尺寸类名。
 * 目标输出：3D 办公室角落图标与菜单使用的轻量内联 SVG 图标（纯 createElement，支持 node --test 直接单测）。
 * 任务边界：纯视觉装饰图标（aria-hidden="true"），可访问名称由调用方按钮或链接提供。
 */
import { createElement, type ReactElement } from 'react';

function iconSvg(
  paths: readonly string[],
  className?: string,
  stroke = false,
): ReactElement {
  return createElement(
    'svg',
    {
      viewBox: '0 0 24 24',
      'aria-hidden': true,
      className,
      fill: stroke ? 'none' : 'currentColor',
      stroke: stroke ? 'currentColor' : undefined,
      strokeWidth: stroke ? 2 : undefined,
      strokeLinecap: stroke ? 'round' : undefined,
      strokeLinejoin: stroke ? 'round' : undefined,
    },
    ...paths.map((d, i) => createElement('path', { key: i, d })),
  );
}

export function MenuIcon(className?: string): ReactElement {
  return iconSvg(['M4 7h16', 'M4 12h16', 'M4 17h16'], className, true);
}

export function CloseIcon(className?: string): ReactElement {
  return iconSvg(['M6 6l12 12', 'M18 6L6 18'], className, true);
}

/** 俯视全景视角图标（立体立方体俯视轮廓，点击切换到俯视全景）。 */
export function OverviewCameraIcon(className?: string): ReactElement {
  return iconSvg(
    ['M12 3L4 7.5v9L12 21l8-4.5v-9L12 3Z', 'M4 7.5L12 12l8-4.5', 'M12 12v9'],
    className,
    true,
  );
}

/** 第三人称跟随视角图标（人物剪影，点击切换回第三人称）。 */
export function FollowCameraIcon(className?: string): ReactElement {
  return iconSvg(
    [
      'M12 6.5a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5Z',
      'M6.5 19a5.5 5.5 0 0 1 11 0',
    ],
    className,
    true,
  );
}

export function GitHubSvgIcon(className?: string): ReactElement {
  return iconSvg(
    [
      'M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.71.5.1.68-.22.68-.49 0-.24-.01-.87-.01-1.71-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.32.1-2.75 0 0 .84-.27 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.32 2.75-1.05 2.75-1.05.55 1.43.2 2.49.1 2.75.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.05 10.05 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z',
    ],
    className,
  );
}

export function XSvgIcon(className?: string): ReactElement {
  return iconSvg(
    [
      'M4 4h3.2l4.1 5.7L16.6 4H20l-6.3 7.2L20.2 20h-3.2l-4.5-6.2L7.2 20H4l6.7-7.6L4 4Z',
    ],
    className,
  );
}

export function MailSvgIcon(className?: string): ReactElement {
  return iconSvg(
    [
      'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7.2L4.2 7h15.6L12 12.2ZM4 16.8V8.4l7.4 5.1a1 1 0 0 0 1.2 0L20 8.4v8.4H4Z',
    ],
    className,
  );
}
