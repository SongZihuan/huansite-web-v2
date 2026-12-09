/**
 * 依赖输入：当前路由路径、布局变体（default / narrow / world）、跳到正文文案、可选页头/页脚节点与主内容。
 * 目标输出：整页语义外壳（跳到正文链接 + 按变体决定是否渲染页头/页脚 + 唯一 main 地标）。
 * 任务边界：纯外壳组装，world（/office* 全屏 3D 体验）不渲染站点顶栏与底栏；用 createElement 编写以便直接单测。
 */
import { createElement, type ReactElement, type ReactNode } from 'react';

export type ChromeVariant = 'default' | 'narrow' | 'world';

const SHELL_CLASS: Record<ChromeVariant, string> = {
  default: 'site-shell',
  narrow: 'site-shell',
  world: 'site-shell site-shell--world',
};

const MAIN_CLASS: Record<ChromeVariant, string> = {
  default: 'page-main',
  narrow: 'page-main page-main--narrow',
  world: 'page-main--world',
};

/** /office 及其子路由使用 world 变体，全屏沉浸不显示站点顶栏与底栏。 */
export function shouldRenderSiteChromeBars(variant: ChromeVariant): boolean {
  return variant !== 'world';
}

export type SiteChromeShellProps = {
  readonly variant: ChromeVariant;
  readonly skipLabel: string;
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  readonly children?: ReactNode;
};

export function SiteChromeShell(props: SiteChromeShellProps): ReactElement {
  const showBars = shouldRenderSiteChromeBars(props.variant);
  return createElement(
    'div',
    { className: SHELL_CLASS[props.variant] },
    createElement(
      'a',
      { className: 'skip', href: '#content' },
      props.skipLabel,
    ),
    showBars ? props.header : null,
    createElement(
      'main',
      { id: 'content', tabIndex: -1, className: MAIN_CLASS[props.variant] },
      props.children,
    ),
    showBars ? props.footer : null,
  );
}
