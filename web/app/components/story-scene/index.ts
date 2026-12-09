/**
 * 依赖输入：外部受控的 stage、业务清单、GitHub/X 遥测数据、操控模式、画质偏好与交互回调。
 * 目标输出：整站单页连续 3D 体验受控组件 StoryExperience，以及可发现物清单与类型导出。
 * 任务边界：本出口不直接导入 Three.js，3D Canvas 仅在客户端由 StoryExperience 懒加载。
 */
export {
  type CameraPresetId,
  getDiscoverableIds,
  type NearbyInteractable,
  STATIC_DISCOVERABLE_IDS,
  type StaticDiscoverableId,
  type StoryControlMode,
  type StoryInteractTarget,
  type StoryQualityPreference,
  type StoryStage,
} from '#/lib/story-discoverables.ts';
export {
  StoryExperience,
  type StoryExperienceProps,
} from './story-experience.tsx';
export type { StoryLayerPhase } from './story-experience-layers.ts';
