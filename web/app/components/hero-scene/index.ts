/**
 * 依赖输入：active 布尔值，用于控制 R3F 渲染循环启停。
 * 目标输出：首页 3D 玩具桌面场景组件。
 * 任务边界：仅供首页 Hero 通过动态 import 按需加载。
 */
export { default as HeroCanvas } from './hero-canvas.tsx';
