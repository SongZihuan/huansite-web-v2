/**
 * 依赖输入：#codehuan（web/data/.generated/codehuan.json，「代码小桓」品牌资料）。
 * 目标输出：品牌名称、介绍、接待员、许可、联系方式、公告与链接。
 * 任务边界：只读取生成后的品牌资料，不渲染界面。
 */
import data from '#codehuan' with { type: 'json' };

export type CodehuanLink = {
  readonly label: string;
  readonly url: string;
  readonly badge?: string;
};

export type Codehuan = {
  readonly name: string;
  readonly type: string;
  readonly owner: string;
  readonly location: string;
  readonly intro: string;
  readonly receptionist: {
    readonly name: string;
    readonly role: string;
    readonly intro: string;
  };
  readonly licensing: { readonly articles: string; readonly code: string };
  readonly contacts: {
    readonly items: readonly {
      readonly name: string;
      readonly value: string;
      readonly link?: string;
    }[];
    readonly tips: string;
    readonly impersonationNote: string;
  };
  readonly announcements: readonly {
    readonly text: string;
    readonly url?: string;
    readonly linkLabel?: string;
  }[];
  readonly quickLinks: readonly CodehuanLink[];
  readonly headerLinks: readonly {
    readonly label: string;
    readonly url: string;
  }[];
  readonly footerLinks: readonly {
    readonly label: string;
    readonly url: string;
  }[];
};

export const codehuan: Codehuan = data as Codehuan;
