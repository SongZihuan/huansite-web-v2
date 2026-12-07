/**
 * 依赖输入：业务列表、当前选中索引与交互回调。
 * 目标输出：办公室视口壳层（懒加载 3D 场景、聚焦时的「返回全景」、深色静态封面）与下方业务切换卡。
 * 任务边界：只负责界面组装，不持有业务数据源；3D 实现在 office-world，经 React.lazy 加载。
 */
export { OfficeSpotlight } from './office-spotlight.tsx';
export { OfficeStage } from './office-stage.tsx';
