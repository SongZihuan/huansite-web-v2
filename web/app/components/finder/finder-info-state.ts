/**
 * 依赖输入：当前视口宽度与高度、简介折叠状态与客户端水合标志（enhanced）。
 * 目标输出：访达简介区折叠模式判定（窄屏 <= 640px 或矮屏 <= 500px（如手机横屏）默认收起，桌面/iPad 恒展开）及纯状态转移函数。
 * 任务边界：纯状态计算，不依赖 React、DOM 或 window 对象。
 */

/** 与 web/app/app.css 的 `@media (max-width: 640px)` 窄屏断点保持一致。 */
export const FINDER_COMPACT_MAX_WIDTH = 640;
/** 矮屏（手机横屏，如 844x390、932x430）高度上限；iPad 横屏高度 >= 744px，不受影响。 */
export const FINDER_SHORT_MAX_HEIGHT = 500;

export type FinderInfoState = {
  /** 当前视口是否启用简介可折叠模式（仅窄屏启用；桌面与 iPad 为 false）。 */
  readonly collapsible: boolean;
  /** 简介详情区是否处于展开状态；非折叠模式恒为 true。 */
  readonly expanded: boolean;
};

/** 判断视口是否落入访达简介可折叠区间：宽度不超过 640px 的窄屏，或高度不超过 500px 的矮屏。 */
export function isFinderInfoCollapsible(
  viewportWidth: number,
  viewportHeight = Number.POSITIVE_INFINITY,
): boolean {
  const narrow =
    Number.isFinite(viewportWidth) &&
    viewportWidth > 0 &&
    viewportWidth <= FINDER_COMPACT_MAX_WIDTH;
  const short =
    Number.isFinite(viewportHeight) &&
    viewportHeight > 0 &&
    viewportHeight <= FINDER_SHORT_MAX_HEIGHT;
  return narrow || short;
}

/** 创建简介初始状态：窄屏默认收起以释放图标区空间，桌面与 iPad 默认展开。 */
export function createFinderInfoState(collapsible = false): FinderInfoState {
  return collapsible
    ? { collapsible: true, expanded: false }
    : { collapsible: false, expanded: true };
}

/** 视口宽度变化时同步折叠模式：跨断点切换重置为目标默认态，同断点内保留用户选择。 */
export function syncFinderInfoViewport(
  state: FinderInfoState,
  viewportWidth: number,
  viewportHeight = Number.POSITIVE_INFINITY,
): FinderInfoState {
  const nextCollapsible = isFinderInfoCollapsible(
    viewportWidth,
    viewportHeight,
  );
  if (nextCollapsible === state.collapsible) return state;
  return createFinderInfoState(nextCollapsible);
}

/** 切换简介展开/收起态；非折叠模式（桌面/iPad）下保持展开不变。 */
export function toggleFinderInfoExpanded(
  state: FinderInfoState,
): FinderInfoState {
  if (!state.collapsible) return state;
  return {
    collapsible: true,
    expanded: !state.expanded,
  };
}

/** 结合客户端水合标志解析最终展开态：SSR 与无 JS 时始终展开，非折叠模式始终展开。 */
export function resolveFinderInfoExpanded(
  state: FinderInfoState,
  enhanced: boolean,
): boolean {
  if (!enhanced || !state.collapsible) return true;
  return state.expanded;
}
