/**
 * 依赖输入：项目白名单（owner 与仓库名）、可选的 GitHub token、上一次的数据。
 * 目标输出：抓取贡献日历、仓库统计与名下公开自建仓库的总 Stars。仓库日期是默认分支最新提交的 committer 时间
 * （committedAt），不是最近推送。失败或缺 token 时逐项回退到上一次的数据。
 * 没有 token 时先读公开仓库列表，再取默认分支最新提交；遇到速率限制就停止。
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
) => Promise<{
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  json(): Promise<unknown>;
}>;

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

class FetchFailure extends Error {
  readonly rateLimited: boolean;
  partial: RepoStats | null = null;

  constructor(message: string, rateLimited = false) {
    super(message);
    this.name = 'FetchFailure';
    this.rateLimited = rateLimited;
  }
}

function headers(token: string | undefined): Record<string, string> {
  const base: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'huansite-web-v2-build',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) base.Authorization = `Bearer ${token}`;
  return base;
}

async function isRateLimited(response: {
  status: number;
  headers?: { get(name: string): string | null };
  json(): Promise<unknown>;
}): Promise<boolean> {
  if (response.status === 429) return true;
  if (response.headers?.get('x-ratelimit-remaining') === '0') return true;
  if (response.status !== 403) return false;
  try {
    const body = await response.json();
    const message = readPath(body, ['message']);
    return typeof message === 'string' && /rate limit/i.test(message);
  } catch {
    return false;
  }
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
  if (!response.ok) {
    const rateLimited = await isRateLimited(response);
    throw new FetchFailure(
      rateLimited ? '速率限制' : `HTTP ${response.status}`,
      rateLimited,
    );
  }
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

/** 提交列表或单条提交里的 committer 时间。作者时间不采用。 */
export function commitDate(payload: unknown): string | null {
  const entry = Array.isArray(payload) ? payload[0] : payload;
  const date = readPath(entry, ['commit', 'committer', 'date']);
  return typeof date === 'string' && !Number.isNaN(Date.parse(date))
    ? date
    : null;
}

/** REST 仓库响应转成 RepoStats。私有仓库一律拒绝。committedAt 另取。 */
export function toRepoStats(
  payload: unknown,
  committedAt: unknown = null,
): RepoStats | null {
  if (readPath(payload, ['private']) !== false) return null;
  return parseRepoStats({
    stars: readPath(payload, ['stargazers_count']),
    language: readPath(payload, ['language']),
    committedAt,
    description: readPath(payload, ['description']),
    url: readPath(payload, ['html_url']),
  });
}

async function repoStatsFromPayload(
  options: {
    owner: string;
    repo: string;
    token: string | undefined;
    fetchImpl: FetchLike;
    timeoutMs?: number;
  },
  payload: unknown,
): Promise<RepoStats> {
  const path = `${encodeURIComponent(options.owner)}/${encodeURIComponent(options.repo)}`;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const branch = readPath(payload, ['default_branch']);
  if (typeof branch !== 'string' || !branch) {
    const failure = new FetchFailure('提交日期缺失');
    failure.partial = toRepoStats(payload, null);
    throw failure;
  }
  let committedAt: string | null = null;
  try {
    const commits = await requestJson(
      options.fetchImpl,
      `${API}/repos/${path}/commits?sha=${encodeURIComponent(branch)}&per_page=1`,
      { headers: headers(options.token) },
      timeoutMs,
    );
    committedAt = commitDate(commits);
  } catch (error) {
    if (error instanceof FetchFailure && error.rateLimited) {
      error.partial = toRepoStats(payload, null);
      throw error;
    }
    committedAt = null;
  }
  if (!committedAt) {
    const failure = new FetchFailure('提交日期缺失');
    failure.partial = toRepoStats(payload, null);
    throw failure;
  }
  const stats = toRepoStats(payload, committedAt);
  if (!stats) throw new FetchFailure('仓库不是公开仓库或格式不对');
  return stats;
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
  return repoStatsFromPayload(options, payload);
}

function reason(error: unknown): string {
  return error instanceof FetchFailure ? error.message : '未知错误';
}

/** 新的仓库统计缺提交时间时，保留上一次已经拿到的 committedAt。 */
function keepCommitDate(
  partial: RepoStats | null,
  previous: RepoStats | undefined,
): RepoStats | null {
  if (!partial) return previous ?? null;
  if (partial.committedAt !== null || !previous?.committedAt) return partial;
  return { ...partial, committedAt: previous.committedAt };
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
): Promise<{
  key: string;
  value: RepoStats | null;
  failure?: string;
  rateLimited?: boolean;
}> {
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
    const partial = error instanceof FetchFailure ? error.partial : null;
    return {
      key,
      value: keepCommitDate(partial, options.previous.repos[key]),
      failure: `${key}（${reason(error)}）`,
      rateLimited: error instanceof FetchFailure && error.rateLimited,
    };
  }
}

const MAX_LIST_PAGES = 20;

/** 单个仓库计入总 Stars 的星标：fork 或私有记 0，格式不对返回 null。 */
function ownedStars(repo: Record<string, unknown>): number | null {
  if (repo.fork === true || repo.private === true) return 0;
  const count = repo.stargazers_count;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
    return null;
  }
  return count;
}

/** 一页公开仓库列表里非 fork、非私有仓库的星标之和；格式不对返回 null。 */
export function sumOwnedStars(
  payload: unknown,
): { stars: number; count: number } | null {
  if (!Array.isArray(payload)) return null;
  let stars = 0;
  for (const item of payload) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const count = ownedStars(item);
    if (count === null) return null;
    stars += count;
  }
  return { stars, count: payload.length };
}

/**
 * 名下所有公开自建仓库（不含 fork）的星标之和。逐页读取公开仓库列表，
 * 有 token 时带上以提高额度。任何一页失败或格式不对都抛错。
 */
export async function fetchTotalStars(options: {
  owner: string;
  token: string | undefined;
  fetchImpl: FetchLike;
  timeoutMs?: number;
}): Promise<number> {
  const owner = encodeURIComponent(options.owner);
  let total = 0;
  for (let page = 1; page <= MAX_LIST_PAGES; page += 1) {
    const payload = await requestJson(
      options.fetchImpl,
      `${API}/users/${owner}/repos?per_page=100&type=owner&page=${page}`,
      { headers: headers(options.token) },
      options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
    const sum = sumOwnedStars(payload);
    if (!sum || !Array.isArray(payload)) {
      throw new FetchFailure('仓库列表格式不对');
    }
    total += sum.stars;
    if (sum.count < 100) return total;
  }
  throw new FetchFailure('仓库列表页数过多');
}

async function resolveTotalStars(
  options: ResolveOptions,
): Promise<{ value: number | undefined; failure?: string }> {
  try {
    const value = await fetchTotalStars({
      owner: options.whitelist.owner,
      token: options.token,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
    });
    return { value };
  } catch (error) {
    return {
      value: options.previous.totalStars,
      failure: `总 Stars（${reason(error)}）`,
    };
  }
}

async function coreRemaining(options: ResolveOptions): Promise<number | null> {
  try {
    const payload = await requestJson(
      options.fetchImpl,
      `${API}/rate_limit`,
      { headers: headers(undefined) },
      options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
    const remaining = readPath(payload, ['resources', 'core', 'remaining']);
    return typeof remaining === 'number' ? remaining : null;
  } catch {
    return null;
  }
}

type RepoResult = {
  key: string;
  value: RepoStats | null;
  failure?: string;
  rateLimited?: boolean;
};

function skippedRepo(
  options: ResolveOptions,
  repo: string,
  why: string,
): RepoResult {
  const key = `${options.whitelist.owner}/${repo}`;
  return {
    key,
    value: options.previous.repos[key] ?? null,
    failure: `${key}（${why}）`,
  };
}

function rememberListedRepos(
  payload: readonly unknown[],
  needed: ReadonlySet<string>,
  found: Map<string, unknown>,
): void {
  for (const item of payload) {
    const name = readPath(item, ['name']);
    if (typeof name === 'string' && needed.has(name)) found.set(name, item);
  }
}

function listPageStep(
  payload: unknown,
  needed: ReadonlySet<string>,
  found: Map<string, unknown>,
): 'done' | 'next' {
  if (!Array.isArray(payload)) return 'done';
  rememberListedRepos(payload, needed, found);
  const complete = [...needed].every((name) => found.has(name));
  return payload.length < 100 || complete ? 'done' : 'next';
}

async function readListPage(
  options: ResolveOptions,
  page: number,
  needed: ReadonlySet<string>,
  found: Map<string, unknown>,
): Promise<'rate-limited' | 'done' | 'next'> {
  const owner = encodeURIComponent(options.whitelist.owner);
  try {
    const payload = await requestJson(
      options.fetchImpl,
      `${API}/users/${owner}/repos?per_page=100&type=owner&page=${page}`,
      { headers: headers(undefined) },
      options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
    return listPageStep(payload, needed, found);
  } catch (error) {
    if (error instanceof FetchFailure && error.rateLimited)
      return 'rate-limited';
    return 'done';
  }
}

/** 公开仓库列表。速率限制时返回 rate-limited；名单外的仓库改走逐仓请求。 */
async function listOwnerRepos(
  options: ResolveOptions,
): Promise<Map<string, unknown> | 'rate-limited'> {
  const needed = new Set(options.whitelist.repos);
  const found = new Map<string, unknown>();
  for (let page = 1; page <= 10; page += 1) {
    const step = await readListPage(options, page, needed, found);
    if (step === 'rate-limited') return 'rate-limited';
    if (step === 'done') break;
  }
  return found;
}

async function resolveListedRepo(
  options: ResolveOptions,
  repo: string,
  payload: unknown,
): Promise<RepoResult> {
  const key = `${options.whitelist.owner}/${repo}`;
  try {
    const value = await repoStatsFromPayload(
      {
        owner: options.whitelist.owner,
        repo,
        token: undefined,
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs,
      },
      payload,
    );
    return { key, value };
  } catch (error) {
    const partial = error instanceof FetchFailure ? error.partial : null;
    return {
      key,
      value: keepCommitDate(partial, options.previous.repos[key]),
      failure: `${key}（${reason(error)}）`,
      rateLimited: error instanceof FetchFailure && error.rateLimited,
    };
  }
}

async function resolveRepos(options: ResolveOptions): Promise<RepoResult[]> {
  const names = options.whitelist.repos;
  if (options.token) {
    return Promise.all(names.map((repo) => resolveRepo(options, repo)));
  }
  const remaining = await coreRemaining(options);
  if (remaining === 0) {
    return names.map((repo) => skippedRepo(options, repo, '速率限制'));
  }
  const listed = await listOwnerRepos(options);
  if (listed === 'rate-limited') {
    return names.map((repo) => skippedRepo(options, repo, '速率限制'));
  }
  const resolved: RepoResult[] = [];
  let stopped = false;
  for (const repo of names) {
    if (stopped) {
      resolved.push(skippedRepo(options, repo, '速率限制'));
      continue;
    }
    const payload = listed.get(repo);
    const item = payload
      ? await resolveListedRepo(options, repo, payload)
      : await resolveRepo(options, repo);
    if (item.rateLimited) stopped = true;
    resolved.push(item);
  }
  return resolved;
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
  const [calendar, repos, stars] = await Promise.all([
    resolveContributions(options),
    resolveRepos(options),
    resolveTotalStars(options),
  ]);
  const failures = [calendar, ...repos, stars].flatMap((item) =>
    item.failure ? [item.failure] : [],
  );
  const repoMap: Record<string, RepoStats> = {};
  for (const item of repos) if (item.value) repoMap[item.key] = item.value;
  const fresh = failures.length < repos.length + 2;
  const generatedAt = fresh
    ? (options.now ?? new Date()).toISOString()
    : options.previous.generatedAt;
  return {
    data: parseGithubData({
      version: 1,
      generatedAt,
      contributions: calendar.value,
      repos: repoMap,
      totalStars: stars.value,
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

/**
 * 按顺序读取各份数据，每一部分（贡献日历、各仓库、总 Stars）取第一份里有的值，
 * 前面的数据缺某一部分时用后面的补上。都没有时返回空状态。
 */
export function loadPrevious(paths: readonly string[]): GithubData {
  const list = paths
    .map((path) => parseGithubData(readJsonFile(path)))
    .filter(hasGithubData);
  const repos: Record<string, RepoStats> = {};
  for (const data of [...list].reverse()) Object.assign(repos, data.repos);
  const totalStars = list.find(
    (data) => data.totalStars !== undefined,
  )?.totalStars;
  return {
    ...emptyGithubData,
    generatedAt:
      list.find((data) => data.generatedAt !== null)?.generatedAt ?? null,
    contributions:
      list.find((data) => data.contributions !== null)?.contributions ?? null,
    repos,
    ...(totalStars !== undefined ? { totalStars } : {}),
  };
}

/** 从项目白名单 JSON 的内容里取 owner 和仓库名，坏数据返回 null。 */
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
