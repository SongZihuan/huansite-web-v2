/**
 * 依赖输入：业务清单（Business 类型）。
 * 目标输出：3D 单页体验的共享类型（Stage、ControlMode、InteractTarget 等）与可发现物 ID 列表。
 * 任务边界：纯类型与轻量 ID 列表，不含碰撞、机位投影或步行物理代码，供 story 布局壳层轻量引用。
 */
import type { Business } from './businesses.ts';

export type StoryStage = 'desk' | 'office' | 'chat' | 'projects';
export type StoryControlMode = 'free' | 'fixed';
export type StoryQualityPreference = 'auto' | 'high' | 'low';

export type StaticDiscoverableId =
  | 'letter'
  | 'frontdesk'
  | 'computer'
  | 'coffee'
  | 'easter:github-wall'
  | 'easter:window-plant'
  | 'easter:whiteboard'
  | 'easter:trophy-shelf';

export type StoryInteractTarget = StaticDiscoverableId | `business:${string}`;

export type InteractableKind =
  | 'business'
  | 'frontdesk'
  | 'computer'
  | 'coffee'
  | 'easter';

export type NearbyInteractable = {
  readonly id: StoryInteractTarget;
  readonly label: string;
  readonly kind: InteractableKind;
};

export type CameraPresetId = 'overview' | 'desks' | 'reception';

export type WalkInput = {
  readonly moveX: number;
  readonly moveZ: number;
};

/** 办公室静态可发现物清单（不含动态业务工位）。 */
export const STATIC_DISCOVERABLE_IDS: readonly StaticDiscoverableId[] = [
  'letter',
  'frontdesk',
  'computer',
  'coffee',
  'easter:github-wall',
  'easter:window-plant',
  'easter:whiteboard',
  'easter:trophy-shelf',
] as const;

/** 返回完整可发现物 ID 列表，供后台 localStorage 记录使用。 */
export function getDiscoverableIds(
  businesses: readonly Business[],
): readonly StoryInteractTarget[] {
  const businessIds = businesses.map(
    (b) => `business:${b.id}` as StoryInteractTarget,
  );
  return ['letter', ...businessIds, ...STATIC_DISCOVERABLE_IDS.slice(1)];
}
