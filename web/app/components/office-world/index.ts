/**
 * 依赖输入：业务清单、当前选中索引、全景切换状态、视口活跃状态与软件渲染标志。
 * 目标输出：与首页同一暗场电影风格的 /office 深夜双工位 3D 场景组件。
 * 任务边界：仅供 /office 视口壳层通过 React.lazy 按需加载。
 */
export { default as OfficeWorldCanvas } from './office-canvas.tsx';
