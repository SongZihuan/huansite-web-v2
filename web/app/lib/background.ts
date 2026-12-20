/**
 * 依赖输入：#profile（web/data/.generated/profile.json，个人档案）。
 * 目标输出：现有关于页使用的背景资料（所在地、时间线、价值观），以及兼容字段。
 * 任务边界：只做形状适配，不渲染界面。不读取 chat-context，不含对话约束。
 */
import { type Profile, profile } from './profile.ts';

export type TimelineEntry = {
  readonly period: string;
  readonly detail: string;
};

export type ValueItem = {
  readonly title: string;
  readonly detail: string;
};

export type BackgroundProfile = {
  readonly location: string;
  readonly identity: readonly string[];
  readonly timeline: readonly TimelineEntry[];
  readonly techFocus: readonly string[];
  readonly values: readonly ValueItem[];
  readonly methodology: readonly string[];
};

function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function featuredTitle(title: string): string {
  return title.endsWith('。') ? title : `${title}。`;
}

export function profileFromGenerated(source: Profile): BackgroundProfile {
  return {
    location: source.person.location,
    identity: [source.bio.intro],
    timeline: source.timeline.map((item) => ({
      period: item.period,
      detail: item.summary,
    })),
    techFocus: paragraphs(source.bio.focus),
    values: source.values.map((item) => ({
      title: featuredTitle(item.title),
      detail: item.detail,
    })),
    methodology: [],
  };
}

export const backgroundProfile: BackgroundProfile =
  profileFromGenerated(profile);
