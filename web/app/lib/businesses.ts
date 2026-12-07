/**
 * 依赖输入：#businesses（web/businesses.json）中的静态业务清单。
 * 目标输出：只读业务列表类型定义，以及按索引循环切换和按 id 查找的纯函数。
 * 任务边界：只负责业务数据的读取与索引计算，不涉及 3D 渲染或界面状态。
 */
import data from '#businesses' with { type: 'json' };

export type CharacterKind = 'worker' | 'robot';
export type BusinessAccent = 'yellow' | 'blue' | 'red' | 'green';

export type BusinessStation = {
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
};

export type BusinessDesk = {
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly color: string;
};

export type Business = {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly description: string;
  readonly url: string;
  readonly role: string;
  readonly character: CharacterKind;
  readonly accent: BusinessAccent;
  readonly station: BusinessStation;
  readonly desk?: BusinessDesk;
};

export const businesses: readonly Business[] =
  data.businesses as readonly Business[];

export function businessById(id: string): Business | undefined {
  return businesses.find((item) => item.id === id);
}

export function stepBusinessIndex(
  current: number,
  delta: number,
  total: number = businesses.length,
): number {
  if (total <= 0) return 0;
  return (((current + delta) % total) + total) % total;
}
