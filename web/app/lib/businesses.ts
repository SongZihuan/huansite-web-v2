/**
 * 依赖输入：#business（同步后的业务清单）与 #businesses（办公室工位坐标）。
 * 目标输出：只读业务列表与工位配置的类型，以及按 id 查找的纯函数。
 * 任务边界：只负责业务数据的读取，不涉及 3D 渲染或界面状态。
 *
 * desk 是办公室里该业务人偶所在工位：x、z 为地面坐标，rotationY 为朝向（弧度），
 * color 为人偶胸带与工位色带（#rrggbb）。缺省时按顺序落入 story-office-layout 的默认槽位。
 */
import catalog from '#business' with { type: 'json' };
import desks from '#businesses' with { type: 'json' };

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

type DeskRecord = {
  readonly id?: unknown;
  readonly x?: unknown;
  readonly z?: unknown;
  readonly rotationY?: unknown;
  readonly color?: unknown;
};

function parseDesk(value: DeskRecord): BusinessDesk | undefined {
  if (
    typeof value.x !== 'number' ||
    typeof value.z !== 'number' ||
    typeof value.rotationY !== 'number' ||
    typeof value.color !== 'string'
  ) {
    return undefined;
  }
  return {
    x: value.x,
    z: value.z,
    rotationY: value.rotationY,
    color: value.color,
  };
}

const deskById = new Map<string, BusinessDesk>();
for (const item of desks.desks as readonly DeskRecord[]) {
  if (typeof item.id !== 'string' || !item.id) continue;
  const desk = parseDesk(item);
  if (desk) deskById.set(item.id, desk);
}

export const businesses: readonly Business[] = catalog.businesses.map(
  (item) => {
    const desk = deskById.get(item.id);
    return {
      id: item.id,
      name: item.name,
      tagline: item.tagline,
      description: item.summary ?? item.tagline,
      url: item.url,
      role: item.tags[0] ?? '业务',
      ...(desk ? { desk } : {}),
    };
  },
);

export function businessById(id: string): Business | undefined {
  return businesses.find((item) => item.id === id);
}

const seated = businesses.filter((item) => item.desk);

/** 办公室入座业务：有工位配置时只摆这些工位，否则按清单顺序落入默认槽位。 */
export const officeBusinesses: readonly Business[] =
  seated.length > 0 ? seated : businesses;
