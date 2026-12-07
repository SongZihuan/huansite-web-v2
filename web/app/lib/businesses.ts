/**
 * 依赖输入：#businesses（web/businesses.json）中的静态业务清单。
 * 目标输出：只读业务列表与工位配置的类型，以及按 id 查找的纯函数。
 * 任务边界：只负责业务数据的读取，不涉及 3D 渲染或界面状态。
 *
 * desk 是办公室里该业务人偶所在工位：x、z 为地面坐标，rotationY 为朝向（弧度），
 * color 为人偶胸带与工位色带（#rrggbb）。缺省时按顺序落入 story-office-layout 的默认槽位。
 */
import data from '#businesses' with { type: 'json' };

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
  readonly desk?: BusinessDesk;
};

export const businesses: readonly Business[] =
  data.businesses as readonly Business[];

export function businessById(id: string): Business | undefined {
  return businesses.find((item) => item.id === id);
}
