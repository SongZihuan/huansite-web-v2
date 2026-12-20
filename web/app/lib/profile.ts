/**
 * 依赖输入：#profile（web/data/.generated/profile.json，个人档案）。
 * 目标输出：身份、简介、时间线、价值观与个人账号。
 * 任务边界：只读取生成后的个人档案，不渲染界面，不含对话约束。
 */
import data from '#profile' with { type: 'json' };

export type ProfileAccount = {
  readonly value: string;
  readonly link: string;
};

export type Profile = {
  readonly person: {
    readonly legalName: string;
    readonly nickname: string;
    readonly role: string;
    readonly location: string;
  };
  readonly bio: { readonly intro: string; readonly focus: string };
  readonly timeline: readonly {
    readonly period: string;
    readonly summary: string;
  }[];
  readonly values: readonly {
    readonly title: string;
    readonly detail: string;
  }[];
  readonly accounts: {
    readonly email: ProfileAccount;
    readonly github: ProfileAccount;
    readonly x: ProfileAccount;
  };
};

export const profile: Profile = data as Profile;
