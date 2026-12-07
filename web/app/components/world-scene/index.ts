/**
 * 依赖输入：调用方传入的 GitHub 贡献日历与 X 粉丝数、浏览器运行环境（WebGL 与减少动态偏好）及 React Router 上下文。
 * 目标输出：首页三幕电影级 3D 代码空间体验壳层（工位副屏展示贡献热力图与粉丝数）与带同款遥测面板的静态降级封面。
 * 任务边界：本出口不直接导入 Three.js，3D Canvas 仅在客户端由 WorldExperience 懒加载。
 */
export {
  WorldExperience,
  type WorldExperienceProps,
} from './world-experience.tsx';
