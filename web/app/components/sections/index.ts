/**
 * 依赖输入：首页路由传入的文案、滚动进度、贡献日历、精选项目与业务列表。
 * 目标输出：首页 Hero、活动面板（贡献热力图与 X 粉丝数）、精选项目、业务卡片与引导区组件。
 * 任务边界：纯展示与按需挂载壳层，不包含路由配置、站点元数据或数据读取。
 */
export { ActivityPanel, type FollowerBadge } from './activity.tsx';
export { BusinessCards } from './business-cards.tsx';
export { FeaturedProjects } from './featured-projects.tsx';
export { Guide } from './guide.tsx';
export { Hero } from './hero.tsx';
