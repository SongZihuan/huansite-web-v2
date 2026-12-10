/**
 * 依赖输入：当前路由路径、布局变体（default / narrow / world）、跳到正文文案、可选页头/页脚节点、
 *   world 变体的官网导航（标签与链接）与主内容。
 * 目标输出：整页语义外壳（跳到正文链接 + 按变体决定是否渲染页头/页脚 + world 变体在 main 之前的
 *   视觉隐藏官网导航 + 唯一 main 地标）。
 * 任务边界：纯外壳组装，world（/office* 全屏 3D 体验）不渲染站点顶栏与底栏，只多一个读屏与键盘可达、
 *   画面上看不见（聚焦时才显示）的官网导航；用 createElement 编写以便直接单测。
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

export type OfficialNavLink = {
  readonly href: string;
  readonly label: string;
};

export type OfficialNav = {
  readonly label: string;
  readonly links: readonly OfficialNavLink[];
};

export type SiteChromeShellProps = {
  readonly variant: ChromeVariant;
  readonly skipLabel: string;
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  /** world 变体在 main 之前渲染的视觉隐藏官网导航；其他变体忽略。 */
  readonly officialNav?: OfficialNav;
  readonly children?: ReactNode;
};

function renderOfficialNav(nav: OfficialNav): ReactElement {
  return createElement(
    'nav',
    { className: 'official-nav', 'aria-label': nav.label },
    createElement(
      'ul',
      null,
      ...nav.links.map((link) =>
        createElement(
          'li',
          { key: link.href },
          createElement('a', { href: link.href }, link.label),
        ),
      ),
    ),
  );
}

export function SiteChromeShell(props: SiteChromeShellProps): ReactElement {
  const showBars = shouldRenderSiteChromeBars(props.variant);
  const officialNav =
    props.variant === 'world' && props.officialNav
      ? renderOfficialNav(props.officialNav)
      : null;
  return createElement(
    'div',
    { className: SHELL_CLASS[props.variant] },
    createElement(
      'a',
      { className: 'skip', href: '#content' },
      props.skipLabel,
    ),
    showBars ? props.header : null,
    officialNav,
    createElement(
      'main',
      { id: 'content', tabIndex: -1, className: MAIN_CLASS[props.variant] },
      props.children,
    ),
    showBars ? props.footer : null,
  );
}
