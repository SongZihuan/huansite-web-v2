/**
 * 依赖输入：#business（同步后的业务清单）与 #businesses（办公室工位槽位与映射）。
 * 目标输出：只读业务列表（含状态、标签、精选、导流访问地址与可选说明）、工位配置的类型，
 *   以及按业务 id、工位槽位查找和按标签汇总的纯函数。
 * 任务边界：只负责业务数据的读取，不涉及 3D 渲染或界面状态。
 *
 * desks 使用通用槽位编号（desk-1、desk-2）。slotToBusiness 把槽位映射到内容仓业务 id。
 * desk 是办公室里该业务人偶所在工位：x、z 为地面坐标，rotationY 为朝向（弧度），
 * color 为人偶胸带与工位色带（#rrggbb）。缺省时按顺序落入 story-office-layout 的默认槽位。
 */
import catalog from '#business' with { type: 'json' };
import deskConfig from '#businesses' with { type: 'json' };
import { withReferralParams } from './referral-url.ts';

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
  /** 带 utm_source / utm_medium 的访问地址。 */
  readonly href: string;
  readonly role: string;
  readonly status: string;
  readonly tags: readonly string[];
  readonly featured: boolean;
  readonly note?: string;
  readonly pricing?: string;
  readonly slotId?: string;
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

function readSlotToBusiness(value: unknown): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  if (!value || typeof value !== 'object') return map;
  for (const [slotId, businessId] of Object.entries(value)) {
    if (typeof businessId === 'string' && businessId) {
      map.set(slotId, businessId);
    }
  }
  return map;
}

const deskBySlot = new Map<string, BusinessDesk>();
for (const item of deskConfig.desks as readonly DeskRecord[]) {
  if (typeof item.id !== 'string' || !item.id) continue;
  const desk = parseDesk(item);
  if (desk) deskBySlot.set(item.id, desk);
}

const slotToBusiness = readSlotToBusiness(
  'slotToBusiness' in deskConfig ? deskConfig.slotToBusiness : undefined,
);

const seatedByBusinessId = new Map<
  string,
  { readonly slotId: string; readonly desk: BusinessDesk }
>();
for (const [slotId, businessId] of slotToBusiness) {
  const desk = deskBySlot.get(slotId);
  if (desk) seatedByBusinessId.set(businessId, { slotId, desk });
}

export const businesses: readonly Business[] = catalog.businesses.map(
  (item) => {
    const seated = seatedByBusinessId.get(item.id);
    return {
      id: item.id,
      name: item.name,
      tagline: item.tagline,
      description: item.summary ?? item.tagline,
      url: item.url,
      href: withReferralParams(item.url),
      role: item.tags[0] ?? '业务',
      status: item.status,
      tags: item.tags,
      featured: item.featured === true,
      ...(item.note ? { note: item.note } : {}),
      ...(item.pricing ? { pricing: item.pricing } : {}),
      ...(seated ? { slotId: seated.slotId, desk: seated.desk } : {}),
    };
  },
);

/** 精选业务。内容仓尚未标记 featured 时回退为全部业务。 */
export function selectFeaturedBusinesses(
  items: readonly Business[],
): readonly Business[] {
  const featured = items.filter((item) => item.featured);
  return featured.length > 0 ? featured : items;
}

export const featuredBusinesses: readonly Business[] =
  selectFeaturedBusinesses(businesses);

export function businessAnchorId(id: string): string {
  return `b-${id}`;
}

export function businessTagAnchorId(tag: string): string {
  return `tag-${tag}`;
}

export type BusinessTagSummary = {
  readonly tag: string;
  readonly count: number;
  readonly firstId: string;
};

/** 按标签首次出现的顺序汇总数量与该标签下第一项业务。 */
export function businessTagSummaries(
  items: readonly Business[],
): readonly BusinessTagSummary[] {
  const summaries: BusinessTagSummary[] = [];
  const indexByTag = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) {
      const existing = indexByTag.get(tag);
      if (existing === undefined) {
        indexByTag.set(tag, summaries.length);
        summaries.push({ tag, count: 1, firstId: item.id });
        continue;
      }
      const current = summaries[existing];
      if (!current) continue;
      summaries[existing] = { ...current, count: current.count + 1 };
    }
  }
  return summaries;
}

export function businessById(id: string): Business | undefined {
  return businesses.find((item) => item.id === id);
}

export function businessBySlotId(slotId: string): Business | undefined {
  return businesses.find((item) => item.slotId === slotId);
}

/** 按内容仓业务 id 或工位槽位编号查找业务。 */
export function businessForInteractId(id: string): Business | undefined {
  return businessBySlotId(id) ?? businessById(id);
}

const seated = businesses.filter((item) => item.desk);

/** 办公室入座业务：有工位配置时只摆这些工位，否则按清单顺序落入默认槽位。 */
export const officeBusinesses: readonly Business[] =
  seated.length > 0 ? seated : businesses;
