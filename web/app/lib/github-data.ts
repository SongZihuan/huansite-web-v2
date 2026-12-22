/**
 * 依赖输入：任意来源的 JSON 值（内容仓同步后的 github.json，或构建时抓取的结果与缓存）。
 * 目标输出：GitHub 数据的类型、空状态，以及把未知值校验成该类型的 parseGithubData。
 * 任务边界：只做形状校验与清洗，不发请求、不读写文件。坏数据按空处理。
 */

export type ContributionDay = {
  readonly date: string;
  readonly count: number;
};

export type Contributions = {
  readonly total: number;
  readonly days: readonly ContributionDay[];
};

export type RepoStats = {
  readonly stars: number;
  readonly language: string | null;
  /** 默认分支最新提交的 committer 时间。没有则是 null。 */
  readonly committedAt: string | null;
  readonly description: string | null;
  readonly url: string;
};

export type GithubData = {
  readonly version: 1;
  readonly generatedAt: string | null;
  readonly contributions: Contributions | null;
  readonly repos: Readonly<Record<string, RepoStats>>;
  /**
   * 名下所有公开自建仓库（不含 fork）的星标之和。只由构建时抓取写入；
   * 内容仓快照没有这个字段，缺失或无效时不带这个字段。
   */
  readonly totalStars?: number;
};

export const emptyGithubData: GithubData = {
  version: 1,
  generatedAt: null,
  contributions: null,
  repos: {},
};

type Json = Record<string, unknown>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const REPO_KEY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function isRecord(value: unknown): value is Json {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function parseDay(value: unknown): ContributionDay | null {
  if (!isRecord(value)) return null;
  const { date, count } = value;
  if (typeof date !== 'string' || !DATE.test(date) || !isCount(count)) {
    return null;
  }
  return { date, count };
}

export function parseContributions(value: unknown): Contributions | null {
  if (!isRecord(value) || !Array.isArray(value.days)) return null;
  const days: ContributionDay[] = [];
  for (const item of value.days) {
    const day = parseDay(item);
    if (!day) return null;
    days.push(day);
  }
  if (days.length === 0) return null;
  days.sort((a, b) => a.date.localeCompare(b.date));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  return { total, days };
}

export function parseRepoStats(value: unknown): RepoStats | null {
  if (!isRecord(value)) return null;
  const { stars, url, committedAt } = value;
  if (!isCount(stars)) return null;
  if (typeof url !== 'string' || !url.startsWith('https://github.com/')) {
    return null;
  }
  return {
    stars,
    language: optionalText(value.language),
    committedAt: isTimestamp(committedAt) ? committedAt : null,
    description: optionalText(value.description),
    url,
  };
}

function parseRepos(value: unknown): Record<string, RepoStats> {
  if (!isRecord(value)) return {};
  const repos: Record<string, RepoStats> = {};
  for (const [key, item] of Object.entries(value)) {
    const stats = REPO_KEY.test(key) ? parseRepoStats(item) : null;
    if (stats) repos[key] = stats;
  }
  return repos;
}

/** 校验整份数据。顶层不是 version 1 的对象时返回空状态。 */
export function parseGithubData(value: unknown): GithubData {
  if (!isRecord(value) || value.version !== 1) return emptyGithubData;
  return {
    version: 1,
    generatedAt: isTimestamp(value.generatedAt) ? value.generatedAt : null,
    contributions: parseContributions(value.contributions),
    repos: parseRepos(value.repos),
    ...(isCount(value.totalStars) ? { totalStars: value.totalStars } : {}),
  };
}

/** 有贡献日历或任意仓库数据时算作非空。 */
export function hasGithubData(data: GithubData): boolean {
  return (
    !!data.contributions ||
    Object.keys(data.repos).length > 0 ||
    data.totalStars !== undefined
  );
}
