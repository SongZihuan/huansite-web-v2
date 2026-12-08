/**
 * 依赖输入：#background（web/data/background.json，与前台小码共用的背景资料）。
 * 目标输出：解析后的结构化背景资料（身份、技术经历时间线、技术方向、价值观、方法论与所在地）。
 * 任务边界：只解析静态 Markdown 文本，不做界面渲染。地理只输出「广州」，不输出学历或海外经历。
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

export type BackgroundProfile = {
  readonly location: string;
  readonly identity: readonly string[];
  readonly timeline: readonly TimelineEntry[];
  readonly techFocus: readonly string[];
  readonly values: readonly ValueItem[];
  readonly methodology: readonly string[];
};

function splitSections(markdown: string): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let current: string | null = null;
  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trim();
    const heading = /^##\s+([A-Z])\./.exec(line);
    if (heading?.[1]) {
      current = heading[1];
      sections.set(current, []);
      continue;
    }
    if (current && line.startsWith('- ')) {
      sections.get(current)?.push(line.slice(2).trim());
    }
  }
  return sections;
}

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

function extractLocation(lines: readonly string[]): string {
  for (const line of lines) {
    const match = /^在(.+?)[。.]?$/.exec(line);
    if (match?.[1]) return match[1].trim();
  }
  return '广州';
}

export function parseBackground(markdown: string): BackgroundProfile {
  const sections = splitSections(markdown);
  const identity = sections.get('A') ?? [];
  const experience = sections.get('B') ?? [];
  const techFocus = sections.get('C') ?? [];
  const values = parseValues(sections.get('D') ?? []);
  const methodology = sections.get('E') ?? [];

  return {
    location: extractLocation(identity),
    identity,
    timeline: parseTimeline(experience),
    techFocus,
    values,
    methodology,
  };
}

export const backgroundProfile: BackgroundProfile = parseBackground(data.text);
