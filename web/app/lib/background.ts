/**
 * 依赖输入：#background（web/data/.generated/profile.json，对外个人介绍 A–G 节）。
 * 目标输出：结构化背景资料（身份、技术经历时间线、技术方向、价值观、方法论与所在地）。
 * 任务边界：只读取公开介绍，不做界面渲染。不读取 chat-context，不含 H 段约束。
 */
import data from '#background' with { type: 'json' };

export type TimelineEntry = {
  readonly period: string;
  readonly detail: string;
};

export type ValueItem = {
  readonly title: string;
  readonly detail: string;
};

export type ProfileSection = {
  readonly id: string;
  readonly title: string;
  readonly items: readonly string[];
};

export type GeneratedProfile = {
  readonly location: string;
  readonly identity: ProfileSection;
  readonly experience: ProfileSection;
  readonly techFocus: ProfileSection;
  readonly values: ProfileSection;
  readonly methodology: ProfileSection;
};

export type BackgroundProfile = {
  readonly location: string;
  readonly identity: readonly string[];
  readonly timeline: readonly TimelineEntry[];
  readonly techFocus: readonly string[];
  readonly values: readonly ValueItem[];
  readonly methodology: readonly string[];
};

function parseTimeline(lines: readonly string[]): TimelineEntry[] {
  const items: TimelineEntry[] = [];
  for (const line of lines) {
    const match = /^(\d{4}[^：:]*)[：:]\s*(.+)$/.exec(line);
    if (match?.[1] && match[2]) {
      items.push({ period: match[1].trim(), detail: match[2].trim() });
    }
  }
  return items;
}

function parseValues(lines: readonly string[]): ValueItem[] {
  return lines.map((line) => {
    const colonIndex = line.indexOf('：');
    const periodIndex = line.indexOf('。');
    const splitAt =
      colonIndex > 0 && (periodIndex < 0 || colonIndex < periodIndex)
        ? colonIndex
        : periodIndex;
    if (splitAt > 0 && splitAt < line.length - 1) {
      return {
        title: `${line.slice(0, splitAt + 1).replace(/：$/, '。')}`,
        detail: line.slice(splitAt + 1).trim(),
      };
    }
    return { title: line, detail: '' };
  });
}

export function profileFromGenerated(
  profile: GeneratedProfile,
): BackgroundProfile {
  return {
    location: profile.location,
    identity: profile.identity.items,
    timeline: parseTimeline(profile.experience.items),
    techFocus: profile.techFocus.items,
    values: parseValues(profile.values.items),
    methodology: profile.methodology.items,
  };
}

export const backgroundProfile: BackgroundProfile = profileFromGenerated(
  data as GeneratedProfile,
);
