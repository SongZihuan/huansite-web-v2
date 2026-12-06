/**
 * 依赖输入：浏览器运行环境与子树中的 3D 场景组件。
 * 目标输出：3D 挂载能力钩子、视口可见性暂停钩子与错误边界降级组件。
 * 任务边界：不直接加载任何 Three.js 代码，保证首屏主包体积不受 3D 依赖影响。
 */
export { SceneErrorBoundary } from './scene-error-boundary.tsx';
export {
  type SceneCapability,
  useSceneCapability,
  useViewportActive,
} from './use-scene-active.ts';
