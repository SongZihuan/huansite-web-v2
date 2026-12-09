/**
 * 依赖输入：localStorage 里读出的原始字符串与当前可发现物清单。
 * 目标输出：「已发现」集合与操控模式偏好的解析、合并和序列化。
 * 任务边界：纯函数，不直接读写 localStorage。坏数据一律按空处理。
 */
import type { StoryControlMode } from './story-office-layout.ts';

export const DISCOVERED_STORAGE_KEY = 'huansite:story:discovered';
export const CONTROL_MODE_STORAGE_KEY = 'huansite:story:control-mode';
export const GESTURE_HINT_STORAGE_KEY = 'huansite:story:gesture-hint-seen';

/** 只保留仍在清单里的 id，去重并保持清单顺序。 */
export function parseDiscovered(
  raw: string | null,
  known: readonly string[],
): string[] {
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const seen = new Set(value.filter((item) => typeof item === 'string'));
  return known.filter((id) => seen.has(id));
}

/** 加入一个 id。不在清单里或已发现时原样返回同一个数组。 */
export function addDiscovered(
  current: readonly string[],
  id: string,
  known: readonly string[],
): readonly string[] {
  if (!known.includes(id) || current.includes(id)) return current;
  const next = new Set([...current, id]);
  return known.filter((item) => next.has(item));
}

export function serializeDiscovered(ids: readonly string[]): string {
  return JSON.stringify(ids);
}

/** 没有偏好或数据无效时返回 null，交给设备档位决定。 */
export function parseControlMode(raw: string | null): StoryControlMode | null {
  return raw === 'free' || raw === 'fixed' ? raw : null;
}

/** 首次进入手势提示是否已经展示过。 */
export function hasSeenGestureHint(raw: string | null): boolean {
  return raw === '1';
}
