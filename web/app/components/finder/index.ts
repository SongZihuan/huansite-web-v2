/**
 * 依赖输入：项目目录条目（lib/catalog.ts 的 CatalogItem）、当前筛选、选中项、视图模式与回调。
 * 目标输出：访达风格的项目窗口（标题栏、工具栏、侧栏、图标或列表、简介面板）和项目元信息行。
 * 任务边界：纯界面组件，状态由调用方持有。未增强（无 JS）时每项直接展示描述和链接。
 */
export { type FinderView, FinderWindow } from './finder-window.tsx';
export { LanguageDot, ProjectMeta } from './project-meta.tsx';
