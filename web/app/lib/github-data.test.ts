import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { emptyGithubData, parseGithubData } from './github-data.ts';

const repo = {
  stars: 3,
  language: 'Go',
  committedAt: '2026-11-16T18:50:03Z',
  description: '描述',
  url: 'https://github.com/SongZihuan/web-301',
};

describe('GitHub 数据校验', () => {
  test('不是对象时返回空状态', () => {
    assert.deepEqual(parseGithubData('坏数据'), emptyGithubData);
  });

  test('version 不是 1 时返回空状态', () => {
    assert.deepEqual(parseGithubData({ version: 2 }), emptyGithubData);
  });

  test('有一天的 count 为负数时 contributions 是 null', () => {
    const data = parseGithubData({
      version: 1,
      contributions: { days: [{ date: '2026-12-01', count: -1 }] },
    });
    assert.equal(data.contributions, null);
  });

  test('total 按天数重新求和，不信任输入里的 total', () => {
    const data = parseGithubData({
      version: 1,
      contributions: {
        total: 999,
        days: [
          { date: '2026-12-02', count: 2 },
          { date: '2026-12-01', count: 1 },
        ],
      },
    });
    assert.equal(data.contributions?.total, 3);
  });

  test('url 不在 github.com 下的仓库被丢弃', () => {
    const data = parseGithubData({
      version: 1,
      repos: { 'SongZihuan/web-301': { ...repo, url: 'https://evil.test/' } },
    });
    assert.deepEqual(data.repos, {});
  });

  test('缺少提交时间时 committedAt 是 null', () => {
    const { committedAt: _ignored, ...rest } = repo;
    const data = parseGithubData({
      version: 1,
      repos: { 'SongZihuan/web-301': rest },
    });
    assert.equal(data.repos['SongZihuan/web-301']?.committedAt, null);
  });

  test('合法仓库原样保留', () => {
    const data = parseGithubData({
      version: 1,
      repos: { 'SongZihuan/web-301': repo },
    });
    assert.deepEqual(data.repos['SongZihuan/web-301'], repo);
  });
});

describe('总 Stars 字段', () => {
  test('非负整数的 totalStars 原样保留', () => {
    const data = parseGithubData({ version: 1, totalStars: 12 });
    assert.equal(data.totalStars, 12);
  });

  test('没有 totalStars 时不带这个字段', () => {
    const data = parseGithubData({ version: 1, repos: {} });
    assert.equal('totalStars' in data, false);
  });

  test('totalStars 为负数或小数时丢弃', () => {
    assert.equal(
      'totalStars' in parseGithubData({ version: 1, totalStars: -1 }),
      false,
    );
    assert.equal(
      'totalStars' in parseGithubData({ version: 1, totalStars: 1.5 }),
      false,
    );
  });
});
