/**
 * 依赖输入：业务清单、选中索引、全景切换状态与视口活跃状态。
 * 目标输出：/office 页面 3D 玩具办公室场景组件。
 * 任务边界：仅供 /office 壳层通过 React.lazy 按需加载。
 */
export { default as OfficeCanvas } from './office-canvas.tsx';
