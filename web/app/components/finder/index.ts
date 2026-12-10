/**
 * 依赖输入：项目目录条目（lib/catalog.ts 的 CatalogItem）、当前筛选、选中项、视图模式、简介折叠态与回调。
 * 目标输出：访达风格的项目窗口（标题栏、工具栏、侧栏、图标或列表、可折叠简介面板）、项目元信息行与简介折叠状态纯函数。
 * 任务边界：纯界面组件，状态由调用方持有。未增强（无 JS）时每项直接展示描述和链接，简介区默认展开。
 */
export {
  createFinderInfoState,
  FINDER_COMPACT_MAX_WIDTH,
  FINDER_SHORT_MAX_HEIGHT,
  type FinderInfoState,
  isFinderInfoCollapsible,
  resolveFinderInfoExpanded,
  syncFinderInfoViewport,
  toggleFinderInfoExpanded,
} from './finder-info-state.ts';
export { type FinderView, FinderWindow } from './finder-window.tsx';
export { LanguageDot, ProjectMeta } from './project-meta.tsx';
