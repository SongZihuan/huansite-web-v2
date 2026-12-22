import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { emptyGithubData, type GithubData } from '../../app/lib/github-data.ts';
import {
  type FetchLike,
  fetchTotalStars,
  loadPrevious,
  parseWhitelist,
  resolveGithubData,
  sumOwnedStars,
  toRepoStats,
  warningLine,
} from './github-data.ts';

const TOKEN = 'test-token-value';
const whitelist = { owner: 'SongZihuan', repos: ['web-301'] };

const previous: GithubData = {
  version: 1,
  generatedAt: '2026-12-01T00:00:00.000Z',
  contributions: { total: 3, days: [{ date: '2026-11-30', count: 3 }] },
  repos: {
    'SongZihuan/web-301': {
      stars: 1,
      language: 'Go',
      committedAt: '2026-11-16T18:50:03Z',
      description: '上一次的描述',
      url: 'https://github.com/SongZihuan/web-301',
    },
  },
};

const repoPayload = {
  private: false,
  stargazers_count: 7,
  language: 'Go',
  pushed_at: '2026-12-05T00:00:00Z',
  default_branch: 'main',
  description: '新的描述',
  html_url: 'https://github.com/SongZihuan/web-301',
};

const calendarPayload = {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            {
              contributionDays: [
                { date: '2026-12-06', contributionCount: 2, color: '#fff' },
                { date: '2026-12-07', contributionCount: 5 },
              ],
            },
          ],
        },
      },
    },
  },
};

function json(body: unknown, status = 200): ReturnType<FetchLike> {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

const commitPayload = [
  {
    sha: 'abc',
    commit: {
      author: { date: '2026-12-01T00:00:00Z' },
      committer: { date: '2026-12-04T08:00:00Z' },
    },
  },
];

const ownerReposPayload = [
  { name: 'web-301', fork: false, private: false, stargazers_count: 7 },
  { name: 'forked', fork: true, private: false, stargazers_count: 100 },
  { name: 'web-design-ball', fork: false, private: false, stargazers_count: 5 },
];

const succeed: FetchLike = (url) => {
  if (url.endsWith('/graphql')) return json(calendarPayload);
  if (url.includes('/users/')) return json(ownerReposPayload);
  if (url.includes('/commits?')) return json(commitPayload);
  return json(repoPayload);
};

const failNetwork: FetchLike = () => Promise.reject(new TypeError('down'));

describe('GitHub 数据抓取与回退', () => {
  test('抓取成功时 committedAt 是默认分支最新提交的 committer 时间', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: succeed,
    });
    assert.equal(
      result.data.repos['SongZihuan/web-301']?.committedAt,
      '2026-12-04T08:00:00Z',
    );
  });

  test('提交接口失败时 committedAt 仍是上一次的时间', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: (url) => {
        if (url.endsWith('/graphql')) return json(calendarPayload);
        if (url.includes('/commits?')) return json({}, 500);
        return json(repoPayload);
      },
    });
    assert.equal(
      result.data.repos['SongZihuan/web-301']?.committedAt,
      '2026-11-16T18:50:03Z',
    );
  });

  test('抓取成功时 repos 的 stars 是新数据 7', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: succeed,
    });
    assert.equal(result.data.repos['SongZihuan/web-301']?.stars, 7);
  });

  test('抓取成功时贡献日历只保留日期和计数', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: succeed,
    });
    assert.deepEqual(result.data.contributions, {
      total: 7,
      days: [
        { date: '2026-12-06', count: 2 },
        { date: '2026-12-07', count: 5 },
      ],
    });
  });

  test('网络失败时回退到上一次的数据', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: failNetwork,
    });
    assert.deepEqual(result.data, previous);
  });

  test('HTTP 500 时仓库数据回退到上一次的 description', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: (url) =>
        url.endsWith('/graphql') ? json(calendarPayload) : json({}, 500),
    });
    assert.equal(
      result.data.repos['SongZihuan/web-301']?.description,
      '上一次的描述',
    );
  });

  test('缺 token 时不请求 GraphQL', async () => {
    const urls: string[] = [];
    await resolveGithubData({
      whitelist,
      token: undefined,
      previous,
      fetchImpl: (url, init) => {
        urls.push(url);
        return succeed(url, init);
      },
    });
    assert.equal(
      urls.some((url) => url.endsWith('/graphql')),
      false,
    );
  });

  test('缺 token 时贡献日历沿用上一次的数据', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: undefined,
      previous,
      fetchImpl: succeed,
    });
    assert.deepEqual(result.data.contributions, previous.contributions);
  });

  test('没有上一次的数据且抓取失败时输出空状态', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous: emptyGithubData,
      fetchImpl: failNetwork,
    });
    assert.deepEqual(result.data, emptyGithubData);
  });

  test('GraphQL 返回坏数据时贡献日历按上一次的数据处理', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: (url) =>
        url.endsWith('/graphql')
          ? json({ data: { user: null } })
          : json(repoPayload),
    });
    assert.deepEqual(result.data.contributions, previous.contributions);
  });

  test('超时的失败原因是「超时」', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      timeoutMs: 5,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () =>
            reject(init.signal.reason),
          );
        }),
    });
    assert.equal(
      result.failures.every((item) => item.includes('超时')),
      true,
    );
  });

  test('有 token 时请求头带 Bearer token', async () => {
    const auth: string[] = [];
    await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: (url, init) => {
        auth.push(init.headers.Authorization ?? '');
        return succeed(url, init);
      },
    });
    assert.equal(
      auth.every((value) => value === `Bearer ${TOKEN}`),
      true,
    );
  });

  test('告警行不包含 token', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: failNetwork,
    });
    assert.equal(warningLine(result.failures)?.includes(TOKEN), false);
  });

  test('没有 token 且遇到速率限制时不再请求后面的仓库', async () => {
    const urls: string[] = [];
    await resolveGithubData({
      whitelist: { owner: 'SongZihuan', repos: ['one', 'two'] },
      token: undefined,
      previous: emptyGithubData,
      fetchImpl: (url) => {
        urls.push(url);
        if (url.endsWith('/rate_limit')) {
          return json({ resources: { core: { remaining: 60 } } });
        }
        return json({ message: 'API rate limit exceeded' }, 403);
      },
    });
    assert.equal(
      urls.some((url) => url.includes('/two')),
      false,
    );
  });

  test('全部成功时没有告警行', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: succeed,
    });
    assert.equal(warningLine(result.failures), null);
  });
});

describe('仓库响应校验', () => {
  test('私有仓库返回 null', () => {
    assert.equal(toRepoStats({ ...repoPayload, private: true }), null);
  });

  test('缺少 private 字段返回 null', () => {
    const { private: _ignored, ...rest } = repoPayload;
    assert.equal(toRepoStats(rest), null);
  });
});

describe('上一次的数据', () => {
  const dir = mkdtempSync(join(tmpdir(), 'huansite-data-'));
  const bad = join(dir, 'bad.json');
  const good = join(dir, 'good.json');
  writeFileSync(bad, '{"version": 1, "repos": "坏数据"');
  writeFileSync(good, JSON.stringify(previous));

  test('第一份是坏数据时读第二份', () => {
    assert.deepEqual(loadPrevious([bad, good]), previous);
  });

  test('第一份缺贡献日历时用第二份的贡献日历补上', () => {
    const noCalendar = join(dir, 'no-calendar.json');
    writeFileSync(
      noCalendar,
      JSON.stringify({ ...previous, contributions: null }),
    );
    assert.deepEqual(
      loadPrevious([noCalendar, good]).contributions,
      previous.contributions,
    );
  });

  test('路径都不存在时返回空状态', () => {
    assert.deepEqual(
      loadPrevious([join(dir, 'a.json'), join(dir, 'b.json')]),
      emptyGithubData,
    );
  });

  test('只剩同步写出的空 github.json 时返回空状态', () => {
    const empty = join(dir, 'empty-github.json');
    writeFileSync(
      empty,
      JSON.stringify({
        version: 1,
        generatedAt: null,
        contributions: null,
        repos: {},
      }),
    );
    assert.deepEqual(
      loadPrevious([join(dir, 'missing.json'), empty]),
      emptyGithubData,
    );
  });
});

describe('白名单', () => {
  test('从 projects 里取出仓库名', () => {
    assert.deepEqual(
      parseWhitelist({ owner: 'SongZihuan', projects: [{ repo: 'HBlog' }] }),
      { owner: 'SongZihuan', repos: ['HBlog'] },
    );
  });

  test('缺少 owner 时返回 null', () => {
    assert.equal(parseWhitelist({ projects: [] }), null);
  });
});

describe('总 Stars', () => {
  test('只累加非 fork、非私有仓库的星标', () => {
    assert.deepEqual(sumOwnedStars(ownerReposPayload), { stars: 12, count: 3 });
  });

  test('列表不是数组时返回 null', () => {
    assert.equal(sumOwnedStars({}), null);
  });

  test('星标不是非负整数时返回 null', () => {
    assert.equal(sumOwnedStars([{ fork: false, stargazers_count: -1 }]), null);
  });

  test('抓取成功时 totalStars 是本次求和结果', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: succeed,
    });
    assert.equal(result.data.totalStars, 12);
  });

  test('翻页读取全部公开仓库并求和', async () => {
    const fullPage = Array.from({ length: 100 }, () => ({
      fork: false,
      private: false,
      stargazers_count: 1,
    }));
    const pages: string[] = [];
    const total = await fetchTotalStars({
      owner: 'SongZihuan',
      token: undefined,
      fetchImpl: (url) => {
        pages.push(url);
        return json(url.endsWith('page=1') ? fullPage : ownerReposPayload);
      },
    });
    assert.equal(total, 112);
    assert.equal(pages.length, 2);
  });

  test('没有 token 时也会请求公开仓库列表', async () => {
    const urls: string[] = [];
    const result = await resolveGithubData({
      whitelist,
      token: undefined,
      previous,
      fetchImpl: (url, init) => {
        urls.push(url);
        return succeed(url, init);
      },
    });
    assert.equal(
      urls.some((url) => url.includes('/users/')),
      true,
    );
    assert.equal(result.data.totalStars, 12);
  });

  test('总 Stars 抓取失败时沿用上一次的 totalStars', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous: { ...previous, totalStars: 40 },
      fetchImpl: (url, init) =>
        url.includes('/users/') ? json({}, 500) : succeed(url, init),
    });
    assert.equal(result.data.totalStars, 40);
    assert.equal(
      result.failures.some((item) => item.startsWith('总 Stars')),
      true,
    );
  });

  test('总 Stars 抓取失败且没有上一次的值时不带 totalStars', async () => {
    const result = await resolveGithubData({
      whitelist,
      token: TOKEN,
      previous,
      fetchImpl: (url, init) =>
        url.includes('/users/') ? json({}, 500) : succeed(url, init),
    });
    assert.equal('totalStars' in result.data, false);
  });
});
