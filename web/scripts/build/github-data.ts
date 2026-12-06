/**
 * 依赖输入：项目白名单（owner 与仓库名）、可选的 GitHub token、上一次的数据。
 * 目标输出：抓取贡献日历与仓库统计，失败或缺 token 时逐项回退到上一次的数据。
 * 任务边界：只导出函数，由 web/scripts/fetch-data.ts 调用。不打印、不返回 token；
 * 告警只含固定文案与 HTTP 状态码。产品源码不得引用本文件。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  type Contributions,
  emptyGithubData,
  type GithubData,
  hasGithubData,
  parseContributions,
  parseGithubData,
  parseRepoStats,
  type RepoStats,
} from '../../app/lib/github-data.ts';

export type FetchLike = (
  input: string,
  init: {
    method?: string;
    headers: Record<string, string>;
    body?: string;
    signal: AbortSignal;
  },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type Whitelist = {
  readonly owner: string;
  readonly repos: readonly string[];
};

export type ResolveResult = {
  readonly data: GithubData;
  /** 每个失败的部分一条，文案不含 token。 */
  readonly failures: readonly string[];
  /** 贡献日历和全部仓库都来自本次抓取。 */
  readonly complete: boolean;
};

const API = 'https://api.github.com';
export const DEFAULT_TIMEOUT_MS = 10_000;

const CALENDAR_QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

class FetchFailure extends Error {}

function headers(token: string | undefined): Record<string, string> {
  const base: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'huansite-web-v2-build',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) base.Authorization = `Bearer ${token}`;
  return base;
}

async function requestJson(
  fetchImpl: FetchLike,
  url: string,
  init: { method?: string; headers: Record<string, string>; body?: string },
  timeoutMs: number,
): Promise<unknown> {
  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await fetchImpl(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    throw new FetchFailure(name === 'TimeoutError' ? '超时' : '网络错误');
  }
  if (!response.ok) throw new FetchFailure(`HTTP ${response.status}`);
  try {
    return await response.json();
  } catch {
    throw new FetchFailure('响应不是 JSON');
  }
}

function readPath(value: unknown, keys: readonly string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (!current || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

/** GraphQL 返回的周数组拍平成只含日期和计数的天数组。 */
export function flattenCalendar(payload: unknown): Contributions | null {
  const weeks = readPath(payload, [
    'data',
    'user',
    'contributionsCollection',
    'contributionCalendar',
    'weeks',
  ]);
  if (!Array.isArray(weeks)) return null;
  const days = weeks.flatMap((week) => {
    const list = readPath(week, ['contributionDays']);
    if (!Array.isArray(list)) return [];
    return list.map((day) => ({
      date: readPath(day, ['date']),
      count: readPath(day, ['contributionCount']),
    }));
  });
  return parseContributions({ days });
}

export async function fetchContributions(options: {
  login: string;
  token: string;
  fetchImpl: FetchLike;
  timeoutMs?: number;
}): Promise<Contributions> {
  const payload = await requestJson(
    options.fetchImpl,
    `${API}/graphql`,
    {
      method: 'POST',
      headers: {
        ...headers(options.token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: CALENDAR_QUERY,
        variables: { login: options.login },
      }),
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  const contributions = flattenCalendar(payload);
  if (!contributions) throw new FetchFailure('贡献日历格式不对');
  return contributions;
}

/** REST 仓库响应转成 RepoStats。私有仓库一律拒绝。 */
export function toRepoStats(payload: unknown): RepoStats | null {
  if (readPath(payload, ['private']) !== false) return null;
  return parseRepoStats({
    stars: readPath(payload, ['stargazers_count']),
    language: readPath(payload, ['language']),
    pushedAt: readPath(payload, ['pushed_at']),
    description: readPath(payload, ['description']),
    url: readPath(payload, ['html_url']),
  });
}

export async function fetchRepo(options: {
  owner: string;
  repo: string;
  token: string | undefined;
  fetchImpl: FetchLike;
  timeoutMs?: number;
}): Promise<RepoStats> {
  const path = `${encodeURIComponent(options.owner)}/${encodeURIComponent(options.repo)}`;
  const payload = await requestJson(
    options.fetchImpl,
    `${API}/repos/${path}`,
    { headers: headers(options.token) },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  const stats = toRepoStats(payload);
  if (!stats) throw new FetchFailure('仓库不是公开仓库或格式不对');
  return stats;
}

function reason(error: unknown): string {
  return error instanceof FetchFailure ? error.message : '未知错误';
}

async function resolveContributions(
  options: ResolveOptions,
): Promise<{ value: Contributions | null; failure?: string }> {
  if (!options.token) {
    return {
      value: options.previous.contributions,
      failure: '贡献日历（缺少 GITHUB_TOKEN）',
    };
  }
  try {
    const value = await fetchContributions({
      login: options.whitelist.owner,
      token: options.token,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
    });
    return { value };
  } catch (error) {
    return {
      value: options.previous.contributions,
      failure: `贡献日历（${reason(error)}）`,
    };
  }
}

async function resolveRepo(
  options: ResolveOptions,
  repo: string,
): Promise<{ key: string; value: RepoStats | null; failure?: string }> {
  const key = `${options.whitelist.owner}/${repo}`;
  try {
    const value = await fetchRepo({
      owner: options.whitelist.owner,
      repo,
      token: options.token,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
    });
    return { key, value };
  } catch (error) {
    return {
      key,
      value: options.previous.repos[key] ?? null,
      failure: `${key}（${reason(error)}）`,
    };
  }
}

type ResolveOptions = {
  whitelist: Whitelist;
  token: string | undefined;
  previous: GithubData;
  fetchImpl: FetchLike;
  now?: Date;
  timeoutMs?: number;
};

/**
 * 抓取全部数据。每一部分独立回退：抓到用新的，抓不到用 previous 里的同一部分，
 * previous 里也没有就留空。本函数不会抛错。
 */
export async function resolveGithubData(
  options: ResolveOptions,
): Promise<ResolveResult> {
  const [calendar, ...repos] = await Promise.all([
    resolveContributions(options),
    ...options.whitelist.repos.map((repo) => resolveRepo(options, repo)),
  ]);
  const failures = [calendar, ...repos].flatMap((item) =>
    item.failure ? [item.failure] : [],
  );
  const repoMap: Record<string, RepoStats> = {};
  for (const item of repos) if (item.value) repoMap[item.key] = item.value;
  const fresh = failures.length < repos.length + 1;
  const generatedAt = fresh
    ? (options.now ?? new Date()).toISOString()
    : options.previous.generatedAt;
  return {
    data: parseGithubData({
      version: 1,
      generatedAt,
      contributions: calendar.value,
      repos: repoMap,
    }),
    failures,
    complete: failures.length === 0,
  };
}

export function readJsonFile(path: string): unknown {
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return undefined;
  }
}

/** 按顺序找第一份校验后非空的数据，都没有时返回空状态。 */
export function loadPrevious(paths: readonly string[]): GithubData {
  for (const path of paths) {
    const data = parseGithubData(readJsonFile(path));
    if (hasGithubData(data)) return data;
  }
  return emptyGithubData;
}

/** 从 web/data/projects.json 的内容里取 owner 和仓库名，坏数据返回 null。 */
export function parseWhitelist(value: unknown): Whitelist | null {
  const owner = readPath(value, ['owner']);
  const projects = readPath(value, ['projects']);
  if (typeof owner !== 'string' || !Array.isArray(projects)) return null;
  const repos = projects
    .map((item) => readPath(item, ['repo']))
    .filter((repo): repo is string => typeof repo === 'string' && !!repo);
  return { owner, repos };
}

export function writeGithubData(path: string, data: GithubData): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

/** 一行告警，只列出失败的部分。 */
export function warningLine(failures: readonly string[]): string | null {
  if (failures.length === 0) return null;
  return `[data] GitHub 数据未全部抓到，已回退到上一次的数据：${failures.join('，')}`;
}
